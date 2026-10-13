package club.rummikub;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.web.server.ResponseStatusException;
import com.google.gson.Gson;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:test;MODE=MySQL;DB_CLOSE_DELAY=-1","spring.jpa.hibernate.ddl-auto=create-drop"})
class GameServiceTest {
    @Autowired GameService games;
    @Autowired GameRepository repository;
    @Test void dealConservesTilesAndCanResume() {
        var view=games.create(); var game=games.load(view.id());
        assertEquals(50,view.poolCount()); assertEquals(14,view.rack().size());
        assertEquals(106,game.pool.size()+game.racks.stream().mapToInt(List::size).sum());
        assertEquals(106,java.util.stream.Stream.concat(game.pool.stream(),game.racks.stream().flatMap(List::stream)).map(Game.Tile::id).distinct().count());
        var next=games.draw(view.id(),0); assertEquals(1,next.version());
        assertEquals(next.rack(),games.get(view.id()).rack());
        assertThrows(ResponseStatusException.class,()->games.draw(view.id(),0));
    }
    @Test void rejectsForeignTilesAndLowOpeningWithoutMutatingState() {
        var view=games.create(); var g=games.load(view.id());
        var tiles=List.of(new Game.Tile("r1","red",1),new Game.Tile("b1","blue",1),new Game.Tile("o1","orange",1));
        g.racks.set(0,new ArrayList<>(tiles)); var saved=repository.findById(g.id).orElseThrow(); saved.snapshot=new Gson().toJson(g); repository.saveAndFlush(saved);
        assertThrows(ResponseStatusException.class,()->games.play(g.id,new GameService.Move(0,List.of(List.of("r1","b1","o1")))));
        assertThrows(ResponseStatusException.class,()->games.play(g.id,new GameService.Move(0,List.of(List.of("r1","b1","foreign")))));
        assertEquals(0,games.get(g.id).version()); assertTrue(games.get(g.id).board().isEmpty());
    }
    @Test void validOpeningWinsAndFinishedGamesRejectMoves() {
        var view=games.create(); var g=games.load(view.id());
        g.racks.set(0,new ArrayList<>(List.of(new Game.Tile("r10","red",10),new Game.Tile("b10","blue",10),new Game.Tile("o10","orange",10))));
        var saved=repository.findById(g.id).orElseThrow(); saved.snapshot=new Gson().toJson(g); repository.saveAndFlush(saved);
        var result=games.play(g.id,new GameService.Move(0,List.of(List.of("r10","b10","o10"))));
        assertEquals("FINISHED",result.status()); assertEquals(0,result.winner()); assertTrue(result.rack().isEmpty());
        assertThrows(ResponseStatusException.class,()->games.draw(g.id,1));
    }
}
