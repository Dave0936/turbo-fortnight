import { Link } from "react-router-dom";
import { dogPhoto } from "../../../shared/breeds";
import { sizeTiers } from "../../../shared/tenant";
import type { Dog } from "../../../shared/types";
import { Icon } from "../../components/Icon";
import { BottomNav, LogoButton, Notice, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";

export function MyDogs() {
  const { actor } = useSession();
  const { data, error } = useLoad<{ dogs: Dog[] }>(actor ? "/me/dogs" : null, [actor?.userId]);
  return (
    <div className="phone">
      <main className="screen screen--nav">
        <header className="app-header">
          <h1 className="h5">My dogs</h1>
          <LogoButton />
        </header>
        {!actor && (
          <Notice>
            <Link to="/account?signin=1">Sign in</Link> to see your dogs' grooming history, standing appointments and photo settings. Booked as a guest? Your text has a link to track the groom.
          </Notice>
        )}
        {error && <Notice>{error}</Notice>}
        {!data && actor && !error && <SkeletonRows n={2} h={76} />}
        <div className="stack-sm">
          {data?.dogs.map((d) => (
            <Link key={d.id} to={`/dogs/${d.id}`} className="dw-run" style={{ textDecoration: "none", color: "inherit" }}>
              <span className="dw-avatar">{dogPhoto(d) ? <img src={dogPhoto(d)} alt="" /> : d.name[0]}</span>
              <span className="dw-run__main">
                {d.name}
                <small>
                  {d.breed} · {sizeTiers.find((s) => s.id === d.size)?.label}
                </small>
              </span>
              <span className="dw-round dw-round--sm" aria-hidden="true">
                <Icon name="arrow-forward" />
              </span>
            </Link>
          ))}
        </div>
        {actor?.role === "client" && (
          <Link to="/dogs/new" className="dw-btn dw-btn--outline dw-btn--block">
            Add another dog
          </Link>
        )}
        <Link to="/book" className="dw-btn dw-btn--block">
          Book a groom
        </Link>
        {actor?.role === "client" && (
          <Link to="/bookings" className="dw-btn dw-btn--outline dw-btn--block">
            My bookings
          </Link>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
