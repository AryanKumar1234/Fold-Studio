package app.fold.studio;

import java.io.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.HexFormat;

/** Run on JDK 17. Test both interrupted transfers and previously saved partial files. */
public class ModelPackTest {
    public static void main(String[] args) throws Exception {
        File dir = Files.createTempDirectory("fold-pack-test").toFile();
        byte[] input = "GGUF-test-payload".getBytes();
        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input));
        ModelPack p = new ModelPack(dir,input.length,hash);
        try {
            p.copy(new ByteArrayInputStream(input,0,5),false,()->false,n->{});
            throw new AssertionError("Truncated file accepted");
        } catch (IOException expected) {}
        if(p.downloaded()!=5 || p.installed()) throw new AssertionError();
        p.copy(new ByteArrayInputStream(input,5,input.length-5),true,()->false,n->{});
        p.verify(()->false);
        if(!p.installed() || p.part.exists()) throw new AssertionError();
        p.remove();
        try {
            p.copy(new ByteArrayInputStream(input),false,()->true,n->{});
            throw new AssertionError("Pause ignored");
        } catch (InterruptedIOException ok) {}
        input[3] = 0;
        p.copy(new ByteArrayInputStream(input),false,()->false,n->{});
        try {
            p.verify(()->false);
            throw new AssertionError("Tampered model accepted");
        } catch (IOException expected) {}
        if(p.installed() || p.downloaded()!=0) throw new AssertionError();
        System.out.println("Truncation, pause, resume, verification, removal and corruption tests passed.");
        if (args.length == 0) return;
        File target = new File(args[0]);
        ModelPack live = new ModelPack(target);
        try {
            live.install(()->live.downloaded()>1024*1024, n->{});
            throw new AssertionError("Live pause ignored");
        } catch (InterruptedIOException expected) {}
        long start = live.downloaded();
        if(start<1024*1024 || live.installed()) throw new AssertionError("No saved partial download");
        System.out.println("Resuming public model from byte "+start);
        live.install(()->false, n->{ if(n<start)throw new AssertionError("Resume restarted from zero"); });
        if(!live.installed()) throw new AssertionError("Missing verified model");
        System.out.println("Installed and verified "+live.downloaded()+" bytes via GitHub Releases");
    }
}
