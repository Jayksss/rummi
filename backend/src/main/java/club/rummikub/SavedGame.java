package club.rummikub;
import jakarta.persistence.*;
@Entity
class SavedGame {
    @Id public String id;
    @Version public Long revision;
    @Lob @Column(columnDefinition="LONGTEXT") public String snapshot;
    protected SavedGame() {}
    SavedGame(String id, String snapshot) { this.id=id; this.snapshot=snapshot; }
}
