package club.rummikub;
import org.springframework.data.jpa.repository.JpaRepository;
interface GameRepository extends JpaRepository<SavedGame, String> {}
