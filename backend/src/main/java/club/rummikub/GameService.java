package club.rummikub;
import com.google.gson.Gson;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.*;
import static club.rummikub.Game.Tile;
@Service
@Transactional
public class GameService {
    private final GameRepository repository;
    private final Gson gson = new Gson();
    private static final String[] NAMES={"나","루나","모카","리오"};
    GameService(GameRepository repository) { this.repository=repository; }
    public record View(String id,long version,int round,String status,int winner,int poolCount,
                       List<Tile> rack,List<Integer> opponentCounts,List<List<Tile>> board,boolean[] opened,List<String> logs) {}
    public record Move(long version,List<List<String>> melds,Integer targetMeld) {
        public Move(long version,List<List<String>> melds) { this(version,melds,null); }
    }
    View view(Game g) { return new View(g.id,g.version,g.round,g.status,g.winner,g.pool.size(),g.racks.get(0),
        g.racks.subList(1,4).stream().map(List::size).toList(),g.board,g.opened,g.logs); }
    public View create() {
        Game g=new Game(); g.id=UUID.randomUUID().toString();
        for(int copy=0;copy<2;copy++) for(String c:List.of("red","blue","orange","black")) for(int v=1;v<=13;v++)
            g.pool.add(new Tile(c+v+"-"+copy,c,v));
        g.pool.add(new Tile("joker-0","black",0)); g.pool.add(new Tile("joker-1","red",0));
        Collections.shuffle(g.pool);
        for(int p=0;p<4;p++) { var rack=new ArrayList<Tile>(); for(int n=0;n<14;n++) rack.add(g.pool.remove(g.pool.size()-1)); g.racks.add(rack); }
        g.log("새 게임을 시작했어요. 첫 등록은 합계 30점 이상!");
        repository.save(new SavedGame(g.id,gson.toJson(g))); return view(g);
    }
    Game load(String id) { return gson.fromJson(repository.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"게임을 찾을 수 없어요.")).snapshot,Game.class); }
    public View get(String id) { return view(load(id)); }
    private void require(boolean condition,String message) { if(!condition) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,message); }
    private void check(Game g,long version) {
        require(g.status.equals("PLAYING"),"이미 종료된 게임이에요.");
        if(g.version!=version) throw new ResponseStatusException(HttpStatus.CONFLICT,"다른 창에서 게임이 변경됐어요. 새로고침해 주세요.");
    }
    public View play(String id,Move move) {
        Game g=load(id); check(g,move.version());
        require(move.melds()!=null && !move.melds().isEmpty(),"조합을 먼저 만들어 주세요.");
        if (move.targetMeld()!=null) return attachToBoard(g,move);
        var remaining=new ArrayList<>(g.racks.get(0)); var submitted=new ArrayList<List<Tile>>(); int points=0;
        for(var ids:move.melds()) {
            require(ids!=null && ids.size()>=3 && ids.size()<=13,"조합은 3~13개의 타일이어야 해요.");
            var meld=new ArrayList<Tile>();
            for(String tileId:ids) {
                var tile=remaining.stream().filter(t->t.id().equals(tileId)).findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.BAD_REQUEST,"보유하지 않거나 중복된 타일이에요."));
                remaining.remove(tile); meld.add(tile);
            }
            int score=Rules.score(meld); require(score>=0,"같은 숫자·다른 색 또는 같은 색·연속 숫자로 조합해 주세요."); points+=score; submitted.add(meld);
        }
        require(g.opened[0] || points>=30,"첫 등록은 조합의 합계가 30점 이상이어야 해요.");
        g.opened[0]=true; g.racks.set(0,remaining); g.board.addAll(submitted); g.passes=0;
        g.log("나 · "+submitted.size()+"개 조합, "+points+"점 등록");
        if(remaining.isEmpty()) finish(g,0); else bots(g);
        return save(g);
    }
    private View attachToBoard(Game g, Move move) {
        require(g.opened[0],"첫 등록 30점을 완료한 뒤 판의 조합에 타일을 붙일 수 있어요.");
        int index=move.targetMeld();
        require(index>=0 && index<g.board.size(),"붙일 판의 조합을 찾지 못했어요.");
        var ids=move.melds().stream().filter(Objects::nonNull).flatMap(Collection::stream).toList();
        var existing=g.board.get(index);
        var existingIds=existing.stream().map(Tile::id).collect(java.util.stream.Collectors.toSet());
        require(ids.size()==new HashSet<>(ids).size(),"중복된 타일은 조합에 넣을 수 없어요.");
        require(ids.containsAll(existingIds),"판에 놓인 타일은 모두 조합에 남아 있어야 해요.");
        require(ids.size()>existingIds.size(),"붙일 타일을 선택해 주세요.");
        var remaining=new ArrayList<>(g.racks.get(0));
        var meld=new ArrayList<Tile>(); int added=0;
        for(String tileId:ids) {
            var boardTile=existing.stream().filter(t->t.id().equals(tileId)).findFirst();
            if(boardTile.isPresent()) meld.add(boardTile.get());
            else {
                var tile=remaining.stream().filter(t->t.id().equals(tileId)).findFirst()
                    .orElseThrow(()->new ResponseStatusException(HttpStatus.BAD_REQUEST,"보유하지 않거나 중복된 타일이에요."));
                remaining.remove(tile); meld.add(tile); added++;
            }
        }
        require(Rules.score(meld)>=0,"선택한 타일을 이 조합에 붙일 수 없어요.");
        g.racks.set(0,remaining); g.board.set(index,meld); g.passes=0;
        g.log("나 · 판의 조합에 "+added+"개 타일 추가");
        if(remaining.isEmpty()) finish(g,0); else bots(g);
        return save(g);
    }
    public View draw(String id,long version) {
        Game g=load(id); check(g,version); drawTile(g,0); bots(g); return save(g);
    }
    private void drawTile(Game g,int p) {
        if(g.pool.isEmpty()) { g.passes++; g.log(NAMES[p]+" · 패스"); }
        else { g.racks.get(p).add(g.pool.remove(g.pool.size()-1)); g.passes=0; g.log(NAMES[p]+" · 타일 1개 가져오기"); }
    }
    private void bots(Game g) {
        for(int p=1;p<4;p++) {
            var rack=g.racks.get(p);
            var moves=g.opened[p] ? Rules.candidates(rack).stream().limit(1).toList() : Rules.opening(rack);
            if(moves.isEmpty()) drawTile(g,p);
            else { for(var meld:moves) { rack.removeAll(meld); g.board.add(meld); } g.opened[p]=true; g.passes=0; g.log(NAMES[p]+" · "+moves.size()+"개 조합 등록"); }
            if(rack.isEmpty()) { finish(g,p); return; }
            if(g.passes>=4) { int best=0; for(int i=1;i<4;i++) if(penalty(g.racks.get(i))<penalty(g.racks.get(best))) best=i; finish(g,best); return; }
        }
        g.round++;
    }
    private int penalty(List<Tile> rack) { return rack.stream().mapToInt(t->t.joker()?30:t.value()).sum(); }
    private void finish(Game g,int p) { g.status="FINISHED"; g.winner=p; g.log(NAMES[p]+" 승리! 게임이 종료됐어요."); }
    private View save(Game g) { g.version++; var entity=repository.findById(g.id).orElseThrow(); entity.snapshot=gson.toJson(g); repository.saveAndFlush(entity); return view(g); }
}
