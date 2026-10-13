package club.rummikub;
import java.util.*;
import static club.rummikub.Game.Tile;
public final class Rules {
    private Rules() {}
    // Returns the value of a legal group/run, including the number represented by a joker.
    public static int score(List<Tile> tiles) {
        if (tiles.size() < 3 || tiles.size() > 13) return -1;
        if (tiles.stream().map(Tile::id).distinct().count() != tiles.size()) return -1;
        var real = tiles.stream().filter(t -> !t.joker()).toList();
        if (real.isEmpty()) return -1;
        if (tiles.size() <= 4 && real.stream().map(Tile::value).distinct().count() == 1
                && real.stream().map(Tile::color).distinct().count() == real.size())
            return real.get(0).value() * tiles.size();
        if (real.stream().map(Tile::color).distinct().count() != 1) return -1;
        int start = -1;
        for (int i = 0; i < tiles.size(); i++) if (!tiles.get(i).joker()) {
            int candidate = tiles.get(i).value() - i;
            if (start != -1 && start != candidate) return -1;
            start = candidate;
        }
        if (start < 1 || start + tiles.size() - 1 > 13) return -1;
        return tiles.size() * (2 * start + tiles.size() - 1) / 2;
    }
    public static List<List<Tile>> candidates(List<Tile> rack) {
        List<List<Tile>> result = new ArrayList<>();
        for (int value=1; value<=13; value++) {
            var group = new ArrayList<Tile>();
            for (String color : List.of("red","blue","orange","black")) {
                final int v = value;
                rack.stream().filter(t -> t.value()==v && t.color().equals(color)).findFirst().ifPresent(group::add);
            }
            if (group.size()>=3) result.add(group);
        }
        for (String color : List.of("red","blue","orange","black")) {
            for (int start=1; start<=11; start++) {
                var run = new ArrayList<Tile>();
                for (int v=start; v<=13; v++) {
                    final int value=v;
                    var tile=rack.stream().filter(t->t.color().equals(color) && t.value()==value).findFirst();
                    if (tile.isEmpty()) break;
                    run.add(tile.get());
                    if (run.size()>=3) result.add(new ArrayList<>(run));
                }
            }
        }
        result.sort(Comparator.comparingInt((List<Tile> t)->score(t)).reversed());
        return result;
    }
    public static List<List<Tile>> opening(List<Tile> rack) { return opening(rack, new ArrayList<>(), 0); }
    private static List<List<Tile>> opening(List<Tile> rack, List<List<Tile>> chosen, int sum) {
        if (sum >= 30) return chosen;
        for (var candidate : candidates(rack)) {
            var remaining = new ArrayList<>(rack); remaining.removeAll(candidate);
            var next = new ArrayList<>(chosen); next.add(candidate);
            var answer = opening(remaining, next, sum + score(candidate));
            if (!answer.isEmpty()) return answer;
        }
        return List.of();
    }
}
