package club.rummikub;
import java.util.*;
public class Game {
    public record Tile(String id, String color, int value) { public boolean joker() { return value == 0; } }
    public String id;
    public long version = 0;
    public int round = 1;
    public String status = "PLAYING";
    public int winner = -1;
    public int passes = 0;
    public List<Tile> pool = new ArrayList<>();
    public List<List<Tile>> racks = new ArrayList<>();
    public List<List<Tile>> board = new ArrayList<>();
    public boolean[] opened = new boolean[4];
    public List<String> logs = new ArrayList<>();
    public void log(String text) { logs.add(0, text); if (logs.size() > 30) logs.remove(logs.size()-1); }
}
