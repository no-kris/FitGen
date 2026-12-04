import type { ReactElement, ReactNode } from "react";
import { Calendar, Dumbbell, User } from "lucide-react";
import NavIcon from "../ui/NavIcon";
import { useDataContext } from "../../context/DataContext";
import { VIEWS, getViewConfig } from "../../views";

export interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps): ReactElement {
  const { view, setView } = useDataContext();
  const { showNav } = getViewConfig(view);

  return (
    <div className="app-container">
      <div className={`content-area ${showNav ? "has-nav" : ""}`}>
        {children}
      </div>
      {showNav && (
        <nav className="bottom-nav" aria-label="Primary navigation">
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
        </nav>
      )}
    </div>
  );
}
