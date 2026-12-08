import { useUpdateAvailable } from "./useUpdateAvailable";

export function App() {
  const update = useUpdateAvailable();
  return (
    <main>
      <h1>金陵路标</h1>
      <p>
        Jinling Lubiao · build <span data-testid="build">{__BUILD_ID__}</span>
      </p>
      {update.available && (
        <button type="button" onClick={update.apply}>
          Update available
        </button>
      )}
    </main>
  );
}
