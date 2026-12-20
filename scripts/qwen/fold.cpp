#include "llama.h"
#include <atomic>
#include <stdexcept>
#include <vector>
#include <string>
#include <memory>
#include <mutex>
#include <functional>
#include <iostream>
#include <algorithm>
#include <thread>
static std::atomic<bool> stopped{false};
static std::mutex lock;
static std::string fold_generate(const std::string &path,const std::string &prompt,const std::function<void(int)> &progress,const std::function<void(const char *,int)> &chunk){
 std::lock_guard<std::mutex> guard(lock);
 stopped=false;
 static std::once_flag init;
 std::call_once(init,[]{llama_backend_init();});
 auto mp=llama_model_default_params();mp.n_gpu_layers=0;mp.use_mmap=true;
 std::unique_ptr<llama_model,decltype(&llama_model_free)> m(llama_model_load_from_file(path.c_str(),mp),llama_model_free);
 if(!m)throw std::runtime_error("Could not load model. Check available storage and RAM.");
 auto v=llama_model_get_vocab(m.get());
 std::vector<llama_token> tokens(6144);
 int n=llama_tokenize(v,prompt.data(),prompt.size(),tokens.data(),tokens.size(),true,true);
 if(n<=0||n>4608)throw std::runtime_error("Input too long. Shorten the source or start a new project.");
 auto cp=llama_context_default_params();cp.n_ctx=6144;cp.n_batch=256;cp.n_ubatch=128;
 cp.n_threads=cp.n_threads_batch=std::min(4u,std::max(1u,std::thread::hardware_concurrency()));
 std::unique_ptr<llama_context,decltype(&llama_free)> ctx(llama_init_from_model(m.get(),cp),llama_free);
 if(!ctx)throw std::runtime_error("Insufficient memory to start generation.");
 auto sample=llama_sampler_chain_init(llama_sampler_chain_default_params());
 std::unique_ptr<llama_sampler,decltype(&llama_sampler_free)> sm(sample,llama_sampler_free);
 llama_sampler_chain_add(sample,llama_sampler_init_penalties(64,1.06f,0,0));
 llama_sampler_chain_add(sample,llama_sampler_init_top_k(25));
 llama_sampler_chain_add(sample,llama_sampler_init_top_p(.92f,1));
 llama_sampler_chain_add(sample,llama_sampler_init_temp(.22f));
 llama_sampler_chain_add(sample,llama_sampler_init_dist(17));
 for(int i=0;i<n;i+=128){
 if(stopped)throw std::runtime_error("Generation stopped");
 progress(-i-1);
 if(llama_decode(ctx.get(),llama_batch_get_one(tokens.data()+i,std::min(128,n-i))))throw std::runtime_error("Prompt processing failed");
 }
 std::string result;
 for(int i=0;i<std::min(3072,6144-n);++i){
 if(stopped)throw std::runtime_error("Generation stopped");
 auto id=llama_sampler_sample(sample,ctx.get(),-1);
 if(llama_vocab_is_eog(v,id))break;
 char piece[4096];int len=llama_token_to_piece(v,id,piece,sizeof(piece),0,false);
 if(len<0)throw std::runtime_error("Invalid model output");
 result.append(piece,len);chunk(piece,len);
 if(i%10==0)progress(i+1);
 if((prompt.find("FOLD_JSON")==std::string::npos && result.find("</html>")!=std::string::npos)||result.find("\n```")!=std::string::npos)break;
 if(llama_decode(ctx.get(),llama_batch_get_one(&id,1)))throw std::runtime_error("Decode failed");
 }
 return result;
}
#ifdef __ANDROID__
#include <jni.h>
extern "C" JNIEXPORT void JNICALL Java_app_fold_studio_Engine_stop(JNIEnv*,jclass){stopped=true;}
extern "C" JNIEXPORT jbyteArray JNICALL Java_app_fold_studio_Engine_run(JNIEnv* e,jobject self,jstring path,jbyteArray input){
 try{
 const char* s=e->GetStringUTFChars(path,nullptr);std::string file(s);e->ReleaseStringUTFChars(path,s);
 std::string query(e->GetArrayLength(input),' ');
 e->GetByteArrayRegion(input,0,query.size(),(jbyte*)query.data());
 auto cb=e->GetMethodID(e->GetObjectClass(self),"progress","(I)V");
 auto part=e->GetMethodID(e->GetObjectClass(self),"chunk","([B)V");
 auto out=fold_generate(file,query,[&](int n){e->CallVoidMethod(self,cb,n);},[&](const char *p,int n){
  jbyteArray b=e->NewByteArray(n);
  if(!b){stopped=true;return;}
  e->SetByteArrayRegion(b,0,n,(const jbyte*)p);
  e->CallVoidMethod(self,part,b);
  e->DeleteLocalRef(b);
  if(e->ExceptionCheck())stopped=true;
 });
 auto bytes=e->NewByteArray(out.size());if(bytes)e->SetByteArrayRegion(bytes,0,out.size(),(const jbyte*)out.data());return bytes;
 }catch(const std::exception& ex){e->ThrowNew(e->FindClass("java/lang/IllegalStateException"),ex.what());return nullptr;}
}
#else
int main(int argc,char**argv){std::string q((std::istreambuf_iterator<char>(std::cin)),{});std::cout<<fold_generate(argv[1],q,[](int){},[](const char*,int){})<<std::endl;}
#endif
