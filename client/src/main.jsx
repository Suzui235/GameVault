import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, readAccessKey, saveAccessKey } from './api.js';
import { DeleteRecord, LibraryForm, statuses } from './LibraryForm.jsx';
import { DocumentList, DocumentSection, ReadStatus, useRead } from './Documents.jsx';
import { EmptyState, LoadingState, SectionIcon } from './Feedback.jsx';
import './style.css';

const sections = [
  { id: 'panel', title: 'Panel', icon: 'dashboard' },
  { id: 'biblioteca', title: 'Mi biblioteca', icon: 'library' },
  { id: 'plataformas', title: 'Plataformas', icon: 'platforms' },
  { id: 'resenas', title: 'Reseñas', icon: 'reviews' },
  { id: 'historial', title: 'Historial', icon: 'history' },
];

function readRoute() {
  return window.location.hash.slice(1) || 'panel';
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span className="brand-controller" />
    </span>
  );
}

const coverHues = [263, 215, 328, 174, 34, 285];

function GameArtwork({ title }) {
  const seed = [...title].reduce((value, character) => (value * 31 + character.codePointAt(0)) >>> 0, 0);
  const mark = title.trim().split(/\s+/).slice(0, 3).map((word) => [...word][0]).join('').toUpperCase();
  return (
    <div className="game-art" aria-hidden="true" style={{ '--cover-hue': coverHues[seed % coverHues.length], '--cover-angle': `${(seed % 45) - 22}deg` }}>
      <span className="game-mark">{mark}</span>
    </div>
  );
}

function GameList({ entries, cards = false, filtered = false }) {
  if (!entries.length) return (
    <EmptyState framed={cards} icon="library"
      title={filtered ? 'No encontramos juegos con esos filtros' : 'Tu biblioteca está vacía'}
      description={filtered ? 'Prueba con otro título, plataforma o estado.' : undefined}
      action={!filtered && <a href="#biblioteca/nuevo" className="button primary">Registrar mi primer juego</a>} />
  );

  return (
    <ul className={cards ? 'game-grid' : 'records'}>
      {entries.map((game) => (
        <li key={game.id}>
          <a className={cards ? 'surface game-card' : 'game-row'} href={`#biblioteca/${game.id}`}>
            {cards ? <GameArtwork title={game.title} /> : <span className="tile violet" aria-hidden="true">{game.title[0]}</span>}
            <div className={cards ? 'card-caption' : 'row-caption'}>
              <span className="record-main"><strong>{game.title}</strong><small>{game.platform?.name} · {game.genre}</small></span>
              <span className={`badge ${game.status.toLowerCase()}`}>{game.status}</span>
              <span className="arrow" aria-hidden="true">›</span>
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Library({ games, platforms }) {
  const [query, setQuery] = useState('');
  const [platform, setPlatform] = useState('');
  const [status, setStatus] = useState('');
  const entries = games.filter((game) => (
    game.title.toLowerCase().includes(query.trim().toLowerCase())
    && (!platform || String(game.platform_id) === platform)
    && (!status || game.status === status)
  ));

  return (
    <section className="library">
      <div className="surface filters">
        <label>Buscar por título<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Escribe un título" /></label>
        <label>Plataforma<select value={platform} onChange={(event) => setPlatform(event.target.value)}>
          <option value="">Todas</option>
          {platforms.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>Estado<select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Todos</option>
          {statuses.map((name) => <option key={name}>{name}</option>)}
        </select></label>
      </div>
      <GameList cards entries={entries} filtered={games.length > 0} />
    </section>
  );
}

function Dashboard({ games }) {
  const activity = useRead('history');
  const finished = games.filter(({ status }) => status === 'Terminado').length;
  const stats = [
    { label: 'Total de juegos', value: games.length, color: 'violet', icon: '▤' },
    ...statuses.map((label, index) => ({
      label: ['Pendientes', 'Jugando', 'Terminados'][index],
      value: games.filter((game) => game.status === label).length,
      color: ['rose', 'blue', 'green'][index],
      icon: ['◷', '▷', '✓'][index],
    })),
  ];

  return (
    <>
      <dl className="stats">
        {stats.map(({ label, value, color, icon }) => (
          <div className="surface stat" key={label}>
            <span className={`tile ${color}`} aria-hidden="true">{icon}</span>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <section className="surface collection-progress">
        <div><h2>Progreso de la colección</h2><p>{finished} de {games.length} juegos terminados</p></div>
        <progress aria-label="Progreso de la colección" value={finished} max={games.length || 1} />
        <strong>{games.length ? Math.round(finished / games.length * 100) : 0}%</strong>
      </section>
      <div className="columns">
        <section className="surface">
          <div className="section-head"><h2>Juegos recientes</h2><a href="#biblioteca">Ver biblioteca <span aria-hidden="true">→</span></a></div>
          <GameList entries={games.slice(0, 3)} />
        </section>
        <section className="surface">
          <div className="section-head"><h2>Actividad reciente</h2><a href="#historial">Ver historial →</a></div>
          {activity.data ? <DocumentList resource="history" entries={activity.data.slice(0, 3)} games={games} /> : <ReadStatus {...activity} />}
        </section>
      </div>
    </>
  );
}

function GameDetails({ libraryGame, onDeleted, onActivityWarning }) {
  const details = useRead(`games/${libraryGame.id}/details`);
  const game = details.data?.game ?? libraryGame;

  return (
    <>
      <a className="back" href="#biblioteca">← Volver a mi biblioteca</a>
      <header className="surface game-hero">
        <GameArtwork title={game.title} />
        <div className="game-hero-copy">
          <p>{game.platform?.name} · {game.genre}</p>
          <h1>{game.title}</h1>
          <span className={`badge ${game.status.toLowerCase()}`}>{game.status}</span>
        </div>
      </header>
      <section className="surface detail">
        <div className="detail-heading"><h2>Ficha del videojuego</h2><span className="source">Supabase</span></div>
        <dl>
          <div><dt>Plataforma</dt><dd>{game.platform?.name}</dd></div>
          <div><dt>Género</dt><dd>{game.genre}</dd></div>
          <div><dt>Estado</dt><dd>{game.status}</dd></div>
          <div><dt>Año de lanzamiento</dt><dd>{game.release_year ?? 'Sin registrar'}</dd></div>
          {game.notes && <div className="full-width"><dt>Notas</dt><dd>{game.notes}</dd></div>}
        </dl>
        <div className="actions">
          <a className="button" href={`#biblioteca/${game.id}/editar`}>Editar</a>
          <DeleteRecord resource="games" entry={game} onDeleted={onDeleted} onActivityWarning={onActivityWarning} />
        </div>
      </section>
      {details.data ? (
        <div className="columns">
          <section className="surface">
            <div className="section-head"><h2>Reseñas</h2><span className="source">MongoDB Atlas</span></div>
            <DocumentList resource="reviews" entries={details.data.reviews} />
          </section>
          <section className="surface">
            <div className="section-head"><h2>Actividad del juego</h2><span className="source">MongoDB Atlas</span></div>
            <DocumentList resource="history" entries={details.data.history} />
          </section>
        </div>
      ) : <ReadStatus {...details} />}
    </>
  );
}

function App() {
  const [connection, setConnection] = useState('Comprobando la conexión con la API…');
  const [route, setRoute] = useState(readRoute);
  const [records, setRecords] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [activityWarning, setActivityWarning] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [needsAccess, setNeedsAccess] = useState(false);
  const [sectionId, recordId, action] = route.split('/');
  const section = sections.find(({ id }) => id === sectionId) || sections[0];
  const platforms = records?.platforms ?? [];
  const games = (records?.games ?? []).map((game) => ({
    ...game,
    platform: platforms.find(({ id }) => id === game.platform_id) ?? game.platform,
  }));
  const isLibrary = section.id === 'biblioteca';
  const isPlatforms = section.id === 'plataformas';
  const resource = isLibrary ? 'games' : 'platforms';
  const entries = isLibrary ? games : platforms;
  const entry = entries.find(({ id }) => String(id) === recordId);
  const creating = recordId === 'nuevo' || recordId === 'nueva';
  const editing = action === 'editar';
  const listPath = `#${section.id}`;
  const detailPath = entry ? `${listPath}/${entry.id}` : listPath;

  function saveRecord(saved) {
    setRecords((current) => {
      const existing = current[resource].some(({ id }) => id === saved.id);
      const next = existing
        ? current[resource].map((item) => item.id === saved.id ? saved : item)
        : [saved, ...current[resource]];
      if (!isLibrary) next.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      return { ...current, [resource]: next };
    });
    window.location.hash = `${section.id}/${saved.id}`;
  }

  function deleteRecord() {
    setRecords((current) => ({ ...current, [resource]: current[resource].filter(({ id }) => id !== entry.id) }));
    window.location.hash = section.id;
  }

  useEffect(() => {
    const onNavigate = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onNavigate);
    return () => window.removeEventListener('hashchange', onNavigate);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    async function loadLibrary() {
      try {
        const [platformData, gameData] = await Promise.all([api('platforms', { signal }), api('games', { signal })]);
        if (!signal.aborted) {
          setRecords({ platforms: platformData, games: gameData });
          setConnection('Supabase conectado');
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401) {
            saveAccessKey('');
            setNeedsAccess(true);
          }
          setConnection('Biblioteca no disponible');
          setLoadError(error.message);
        }
      }
    }
    loadLibrary();
    return () => controller.abort();
  }, [attempt]);

  const managesRecords = isLibrary || isPlatforms;
  const hasGameHero = records && isLibrary && entry && !editing;
  let heading = section.title;
  if (managesRecords && recordId) {
    if (creating) heading = isLibrary ? 'Registrar videojuego' : 'Nueva plataforma';
    else if (editing) heading = isLibrary ? 'Editar videojuego' : 'Editar plataforma';
    else heading = entry?.title ?? entry?.name ?? 'Detalle';
  }

  if (needsAccess) {
    return (
      <main className="access-page">
        <section className="surface access-card" aria-labelledby="access-title">
          <header className="access-banner">
            <GameArtwork title="GameVault" />
            <div className="access-brand"><BrandMark /><h1 id="access-title">GameVault</h1></div>
          </header>
        <form className="surface edit-form" onSubmit={(event) => {
          event.preventDefault();
          const key = new FormData(event.currentTarget).get('accessKey').trim();
          if (!/^[!-~]{32,256}$/.test(key)) {
            setLoadError('Escribe una clave de acceso de 32 a 256 caracteres sin espacios.');
            return;
          }
          saveAccessKey(key);
          setNeedsAccess(false);
          setLoadError('');
          setAttempt((value) => value + 1);
        }}>
          <label>Clave de acceso<input name="accessKey" type="password" required autoComplete="current-password" /></label>
          {loadError && <p className="error" role="alert">{loadError}</p>}
          <div className="actions"><button className="button primary">Abrir biblioteca</button></div>
        </form>
        </section>
      </main>
    );
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <a className="brand" href="#panel"><BrandMark />GameVault</a>
        <nav aria-label="Navegación principal">
          {sections.map(({ id, title, icon }) => (
            <a key={id} href={`#${id}`} aria-current={section.id === id ? 'page' : undefined}>
              <SectionIcon name={icon} /><span>{title}</span>
            </a>
          ))}
        </nav>
        <p className={`connection ${records ? 'connected' : ''}`} role="status">{connection}</p>
        {readAccessKey() && (
          <button className="button" onClick={() => {
            saveAccessKey('');
            window.location.reload();
          }}>Cerrar sesión</button>
        )}
      </aside>
      <main>
        {!hasGameHero && <header className="page-head">
          <div>
            <h1>{heading}</h1>
            {section.id === 'panel' && <p>Biblioteca personal de videojuegos</p>}
          </div>
          {records && managesRecords && !recordId && entries.length > 0 && (
            <a className="button primary" href={`${listPath}/${isLibrary ? 'nuevo' : 'nueva'}`}>
              {isLibrary ? 'Registrar videojuego' : 'Nueva plataforma'}
            </a>
          )}
        </header>}
        {activityWarning && <div className="surface activity-warning" role="alert">
          <p>El cambio se aplicó en Supabase. No se pudo confirmar su registro en el historial de MongoDB Atlas.</p>
          <button className="button" onClick={() => setActivityWarning(false)}>Cerrar aviso</button>
        </div>}
        {loadError && <div className="surface empty" role="alert">
          <p>No se pudo cargar la biblioteca. {loadError}</p>
          <button className="button" onClick={() => {
            setLoadError('');
            setConnection('Comprobando la conexión con la API…');
            setAttempt((value) => value + 1);
          }}>Reintentar</button>
        </div>}
        {!records && !loadError && <LoadingState label="Cargando biblioteca…" variant={section.id === 'panel' || managesRecords ? 'cards' : 'rows'} />}
        {records && section.id === 'panel' && <Dashboard games={games} />}
        {records && managesRecords && (creating || (editing && entry)) && (
          <LibraryForm key={route} resource={resource} entry={creating ? undefined : entry} platforms={platforms} back={detailPath} onSaved={saveRecord} onActivityWarning={() => setActivityWarning(true)} />
        )}
        {records && managesRecords && recordId && !creating && !entry && (
          <p className="empty">No se encontró el registro. <a href={listPath}>Volver al listado</a></p>
        )}
        {records && isLibrary && !recordId && <Library games={games} platforms={platforms} />}
        {records && isLibrary && entry && !editing && <GameDetails key={entry.id} libraryGame={entry} onDeleted={deleteRecord} onActivityWarning={() => setActivityWarning(true)} />}
        {records && isPlatforms && !recordId && (
          <section>
            {!platforms.length && <EmptyState framed icon="platforms" title="Todavía no hay plataformas"
              description="Registra una plataforma para organizar tus videojuegos."
              action={<a className="button primary" href="#plataformas/nueva">Registrar mi primera plataforma</a>} />}
            <ul className="game-grid">
              {platforms.map(({ id, name }) => {
                const count = games.filter((game) => game.platform_id === id).length;
                return (
                  <li key={id}>
                    <a className="surface platform-card" href={`#plataformas/${id}`}>
                      <span className="tile blue"><SectionIcon name="platforms" /></span>
                      <strong>{name}</strong><small>{count} {count === 1 ? 'juego' : 'juegos'}</small>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {records && isPlatforms && entry && !editing && <>
          <a className="back" href="#plataformas">← Volver a plataformas</a>
          <section className="surface detail">
            <p>Juegos asociados: {games.filter((game) => game.platform_id === entry.id).length}</p>
            <div className="actions">
              <a className="button" href={`${detailPath}/editar`}>Editar</a>
              <DeleteRecord key={entry.id} resource="platforms" entry={entry} onDeleted={deleteRecord} />
            </div>
          </section>
        </>}
        {records && section.id === 'resenas' && <DocumentSection key="reviews" resource="reviews" games={games} />}
        {records && section.id === 'historial' && <DocumentSection key="history" resource="history" games={games} />}
      </main>
    </div>
  );
}

function GameVault() {
  const [hasEntered, setHasEntered] = useState(() => sessionStorage.getItem('gamevault-welcome') === 'seen');
  const [leaving, setLeaving] = useState(false);
  if (hasEntered) return <App />;

  function finishWelcome() {
    sessionStorage.setItem('gamevault-welcome', 'seen');
    setHasEntered(true);
  }

  return (
    <main className={`welcome${leaving ? ' welcome-leaving' : ''}`}
      onAnimationEnd={(event) => {
        if (leaving && event.target === event.currentTarget) finishWelcome();
      }}>
      <div className="welcome-visual" aria-hidden="true"><GameArtwork title="GameVault" /></div>
      <div className="welcome-content">
        <div className="welcome-logo"><BrandMark /></div>
        <h1>GameVault</h1>
        <p>Tu biblioteca personal de videojuegos. Organiza tu colección y guarda tus reseñas en un solo lugar.</p>
        <button className="button primary welcome-button" onClick={() => setLeaving(true)} disabled={leaving}>
          Entrar a GameVault <span aria-hidden="true">→</span>
        </button>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<GameVault />);
