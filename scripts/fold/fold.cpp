#include "llama.h"
#include <jni.h>
#include <algorithm>
#include <atomic>
#include <memory>
#include <mutex>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

namespace {
std::atomic<bool> stopped{false};
std::mutex engine;
std::unique_ptr<llama_model, decltype(&llama_model_free)> model(nullptr, llama_model_free);
std::string loaded;

void unload() {
    model.reset();
    loaded.clear();
}

void load(const std::string &path) {
    if (model && path == loaded) return;
    // Never hold the weights of two models at once, even during a switch.
    unload();
    static std::once_flag init;
    std::call_once(init, [] { llama_backend_init(); });
    auto params = llama_model_default_params();
    params.n_gpu_layers = 0;
    params.use_mmap = true;
    model.reset(llama_model_load_from_file(path.c_str(), params));
    if (!model) throw std::runtime_error("Could not load model. Check available storage and RAM.");
    loaded = path;
}

// Only immutable weights survive between requests. Each turn gets fresh memory
// and sampling state, including after a cancellation or a New chat action.
std::string generate(JNIEnv *env, jobject self, const std::string &path, const std::string &prompt) {
    std::lock_guard<std::mutex> guard(engine);
    stopped = false;
    jclass cls = env->GetObjectClass(self);
    jmethodID progress = env->GetMethodID(cls, "progress", "(I)V");
    jmethodID chunk = env->GetMethodID(cls, "chunk", "([B)V");
    jfieldID budget = env->GetFieldID(cls, "budget", "I");
    jfieldID limit = env->GetFieldID(cls, "limited", "Z");
    if (env->ExceptionCheck()) return {};
    auto check = [&](int n) {
        env->CallVoidMethod(self, progress, n);
        if (stopped || env->ExceptionCheck()) throw std::runtime_error("Generation stopped");
    };
    check(0);
    load(path);
    check(0);
    const auto *vocab = llama_model_get_vocab(model.get());
    std::vector<llama_token> tokens(4608);
    int n = llama_tokenize(vocab, prompt.data(), prompt.size(), tokens.data(), tokens.size(), true, true);
    if (n <= 0 || n > int(tokens.size()))
        throw std::runtime_error("Input too long. Shorten the message or start a new chat.");

    const int output = std::min(env->GetIntField(self, budget), 6144 - n);
    auto params = llama_context_default_params();
    params.n_ctx = ((n + output + 255) / 256) * 256;
    params.n_batch = params.n_ubatch = 128;
    params.n_threads = params.n_threads_batch = std::clamp(std::thread::hardware_concurrency(), 1u, 4u);
    std::unique_ptr<llama_context, decltype(&llama_free)> ctx(
        llama_init_from_model(model.get(), params), llama_free);
    if (!ctx) {
        unload();
        throw std::runtime_error("Not enough memory. Close other apps or choose a smaller Fold model.");
    }
    std::unique_ptr<llama_sampler, decltype(&llama_sampler_free)> sampler(
        llama_sampler_chain_init(llama_sampler_chain_default_params()), llama_sampler_free);
    llama_sampler_chain_add(sampler.get(), llama_sampler_init_penalties(64, 1.06f, 0, 0));
    llama_sampler_chain_add(sampler.get(), llama_sampler_init_top_k(25));
    llama_sampler_chain_add(sampler.get(), llama_sampler_init_top_p(.92f, 1));
    llama_sampler_chain_add(sampler.get(), llama_sampler_init_temp(.22f));
    llama_sampler_chain_add(sampler.get(), llama_sampler_init_dist(17));

    for (int i = 0; i < n; i += 128) {
        check(-i - 1);
        if (llama_decode(ctx.get(), llama_batch_get_one(tokens.data() + i, std::min(128, n-i))))
            throw std::runtime_error("Prompt processing failed");
    }
    std::string result;
    result.reserve(4096);
    for (int i = 0; i < output; ++i) {
        if (stopped) throw std::runtime_error("Generation stopped");
        auto id = llama_sampler_sample(sampler.get(), ctx.get(), -1);
        // Markdown fences and HTML tags are content. Only the vocabulary
        // knows which tokens end a normal assistant turn.
        if (llama_vocab_is_eog(vocab, id)) return result;
        char piece[4096];
        int len = llama_token_to_piece(vocab, id, piece, sizeof(piece), 0, false);
        if (len < 0) throw std::runtime_error("Invalid model output");
        result.append(piece, len);
        jbyteArray bytes = env->NewByteArray(len);
        if (!bytes) return {};
        env->SetByteArrayRegion(bytes, 0, len, reinterpret_cast<const jbyte *>(piece));
        env->CallVoidMethod(self, chunk, bytes);
        env->DeleteLocalRef(bytes);
        if (env->ExceptionCheck()) return {};
        if (i + 1 < output && llama_decode(ctx.get(), llama_batch_get_one(&id, 1)))
            throw std::runtime_error("Decode failed");
    }
    env->SetBooleanField(self, limit, JNI_TRUE);
    return result;
}
} // namespace

extern "C" JNIEXPORT void JNICALL Java_app_fold_studio_Engine_stop(JNIEnv *, jclass) {
    stopped = true;
}

extern "C" JNIEXPORT void JNICALL Java_app_fold_studio_Engine_unload(JNIEnv *, jclass) {
    std::lock_guard<std::mutex> guard(engine);
    unload();
}

extern "C" JNIEXPORT jbyteArray JNICALL Java_app_fold_studio_Engine_run(
    JNIEnv *env, jobject self, jstring path, jbyteArray input) {
    try {
        const char *name = env->GetStringUTFChars(path, nullptr);
        if (!name) return nullptr;
        std::string file(name);
        env->ReleaseStringUTFChars(path, name);
        std::string query(env->GetArrayLength(input), ' ');
        env->GetByteArrayRegion(input, 0, query.size(), reinterpret_cast<jbyte *>(query.data()));
        if (env->ExceptionCheck()) return nullptr;
        auto out = generate(env, self, file, query);
        if (env->ExceptionCheck()) return nullptr;
        jbyteArray bytes = env->NewByteArray(out.size());
        if (bytes) env->SetByteArrayRegion(bytes, 0, out.size(), reinterpret_cast<const jbyte *>(out.data()));
        return bytes;
    } catch (const std::exception &ex) {
        if (!env->ExceptionCheck())
            env->ThrowNew(env->FindClass("java/lang/IllegalStateException"), ex.what());
        return nullptr;
    }
}
