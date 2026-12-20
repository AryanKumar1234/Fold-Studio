package app.fold.studio;

import java.io.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;

public class ModelPackTest {
    private static Map<String,ModelPack> catalog(File dir) throws Exception {
        return ModelPack.catalog(dir, new FileInputStream("android/app/src/main/assets/qwen.tsv"));
    }
    public static void main(String[] args) throws Exception {
        File dir = Files.createTempDirectory("fold-pack-test").toFile();
        Map<String,ModelPack> models = catalog(dir);
        if (!models.keySet().equals(Set.of("15","2","3","4"))) throw new AssertionError();
        if (!models.get("15").file.getName().equals("conversation15.gguf") ||
            models.get("4").expected <= Integer.MAX_VALUE) throw new AssertionError();
        byte[] input = "GGUF-test-payload".getBytes();
        String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input));
        ModelPack p = new ModelPack(dir,"2",input.length,hash,"",8);
        Files.write(models.get("15").part.toPath(), input);
        try {
            p.copy(new ByteArrayInputStream(input,0,5),0,8,()->false,n->{});
            throw new AssertionError("Truncated file accepted");
        } catch (IOException expected) {}
        if(p.downloaded()!=5 || p.installed()) throw new AssertionError();
        p.copy(new ByteArrayInputStream(input,5,3),5,8,()->false,n->{});
        try {
            p.copy(new ByteArrayInputStream(input,8,8),8,16,()->p.downloaded()>8,n->{});
            throw new AssertionError("Pause ignored");
        } catch (InterruptedIOException ok) {}
        p.copy(new ByteArrayInputStream(input,8,8),8,16,()->false,n->{});
        p.copy(new ByteArrayInputStream(input,16,1),16,17,()->false,n->{});
        try { p.verify(()->true); throw new AssertionError(); } catch(InterruptedIOException ok) {}
        p.verify(()->false);
        if(!p.installed() || p.part.exists()) throw new AssertionError();
        p.remove();
        if (models.get("15").downloaded()!=input.length) throw new AssertionError("Other download removed");
        input[3] = 0;
        p.copy(new ByteArrayInputStream(input),0,input.length,()->false,n->{});
        try { p.verify(()->false); throw new AssertionError("Corrupt model accepted"); } catch (IOException ok) {}
        if(p.installed() || p.downloaded()!=0) throw new AssertionError();
        System.out.println("Model isolation, multi-part resume, verification, removal and corruption tests passed.");
        if (args.length == 0) return;
        ModelPack live = catalog(new File(args[0])).get(args.length>1 ? args[1] : "15");
        long pauseAt = live.id.equals("4") ? 2150000000L : 1048576L;
        try {
            live.install(()->live.downloaded()>=pauseAt,n->{});
            throw new AssertionError("Live pause ignored");
        } catch (InterruptedIOException ok) {}
        long start = live.downloaded();
        if(start<pauseAt || live.installed()) throw new AssertionError("No partial download");
        System.out.println("Resuming model "+live.id+" from byte "+start);
        live.install(()->false,n->{if(n<start)throw new AssertionError("Restarted from zero");});
        if(!live.installed())throw new AssertionError();
        System.out.println("Installed and verified "+live.downloaded()+" bytes via GitHub Releases");
    }
}
