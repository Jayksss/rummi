package club.rummikub;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.*;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import java.util.Map;
@RestController
@RequestMapping("/api")
public class GameController {
    private final GameService games;
    GameController(GameService games) { this.games=games; }
    @GetMapping("/health") public Map<String,String> health() { return Map.of("status","ok"); }
    @PostMapping("/games") public GameService.View create() { return games.create(); }
    @GetMapping("/games/{id}") public GameService.View get(@PathVariable String id) { return games.get(id); }
    @PostMapping("/games/{id}/play") public GameService.View play(@PathVariable String id,@RequestBody GameService.Move move) { return games.play(id,move); }
    public record Draw(long version) {}
    @PostMapping("/games/{id}/draw") public GameService.View draw(@PathVariable String id,@RequestBody Draw draw) { return games.draw(id,draw.version()); }
    @ExceptionHandler(ResponseStatusException.class) ResponseEntity<Map<String,String>> error(ResponseStatusException e) { return ResponseEntity.status(e.getStatusCode()).body(Map.of("message",e.getReason()==null?"요청을 처리할 수 없어요.":e.getReason())); }
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class) ResponseEntity<Map<String,String>> conflict() { return ResponseEntity.status(409).body(Map.of("message","게임 상태가 변경됐어요. 새로고침해 주세요.")); }
}
