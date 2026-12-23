import Link from "next/link";
import { DiscoverEventCard } from "@/components/discover/DiscoverEventCard";
import { HOME_EVENTS_EMPTY } from "@/lib/homePageContent";

/**
 * @param {{ events?: Array<Record<string, any>> }} props
 */
export function HomePublicEvents({ events = [] }) {
  const list = Array.isArray(events) ? events : [];

  return (
    <section
      id="evenements"
      className="home-section"
      aria-labelledby="home-events-heading"
    >
      <div className="home-section-head">
        <p className="home-eyebrow">Événements publics</p>
        <h2 id="home-events-heading" className="home-section-title">
          À vous de participer !
        </h2>
        <p className="home-section-lead">
          Retrouvez les événements publics en cours et à venir, publiés dans
          l’annuaire AVOTE.
        </p>
      </div>

      {list.length === 0 ? (
        <div className="home-events-empty" role="status">
          <p>{HOME_EVENTS_EMPTY}</p>
        </div>
      ) : (
        <div className="home-events-grid">
          {list.map((event) => (
            <DiscoverEventCard
              key={event.id || event.slug}
              event={event}
            />
          ))}
        </div>
      )}

      <div className="home-section-cta">
        <Link href="/discover" className="home-btn home-btn-secondary">
          Tous les événements
        </Link>
      </div>
    </section>
  );
}
