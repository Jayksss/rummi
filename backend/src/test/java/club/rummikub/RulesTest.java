package club.rummikub;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static club.rummikub.Game.Tile;
class RulesTest {
    Tile t(String c,int v) { return new Tile(c+v,c,v); }
    @Test void validGroupAndRun() {
        assertEquals(30,Rules.score(List.of(t("red",10),t("blue",10),t("black",10))));
        assertEquals(33,Rules.score(List.of(t("red",10),t("red",11),t("red",12))));
    }
    @Test void rejectsDuplicatesGapsAndWraparound() {
        assertEquals(-1,Rules.score(List.of(t("red",10),new Tile("other","red",10),t("blue",10))));
        assertEquals(-1,Rules.score(List.of(t("red",1),t("red",2),t("red",4))));
        assertEquals(-1,Rules.score(List.of(t("red",12),t("red",13),t("red",1))));
    }
    @Test void jokerHasRepresentedValue() {
        assertEquals(30,Rules.score(List.of(t("red",9),t("black",0),t("red",11))));
        assertEquals(21,Rules.score(List.of(t("red",7),t("black",0),t("blue",7))));
        assertEquals(-1,Rules.score(List.of(t("black",0),t("red",1),t("red",2))));
    }
    @Test void botCanOpenWithMultipleMelds() {
        var hand=List.of(t("red",4),t("blue",4),t("black",4),t("red",7),t("blue",7),t("black",7));
        assertEquals(2,Rules.opening(hand).size());
        assertEquals(6,Rules.opening(hand).stream().flatMap(List::stream).distinct().count());
    }
}
