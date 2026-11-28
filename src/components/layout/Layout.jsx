import NavIcon from "../ui/NavIcon";
import { Calendar, Dumbbell, User } from "lucide-react";
import { useDataContext } from "../../context/DataContext";
import { VIEWS, getViewConfig } from "../../views";

export default function Layout({ children }) {
  const { view, setView } = useDataContext();
  const { showNav } = getViewConfig(view);

  return (
    <div className="app-container">
      <div className={`content-area ${showNav ? "has-nav" : ""}`}>
        {children}
      </div>
      {showNav && (
        <div className="bottom-nav">
          <NavIcon
            icon={Calendar}
            label="PLAN"
            onClick={() => setView(VIEWS.PLAN)}
            active={view === VIEWS.PLAN}
          />
          <NavIcon
            icon={Dumbbell}
            label="LOGS"
            onClick={() => setView(VIEWS.LOGS)}
            active={view === VIEWS.LOGS}
          />
          <NavIcon
            icon={User}
            label="PROFILE"
            onClick={() => setView(VIEWS.PROFILE)}
            active={view === VIEWS.PROFILE}
          />
        </div>
      )}
    </div>
  );
}
