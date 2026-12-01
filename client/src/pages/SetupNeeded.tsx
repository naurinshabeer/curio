/** Shown instead of the app when client/.env hasn't been filled in yet. */
export function SetupNeeded() {
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="brutal max-w-lg rounded-[14px] bg-sheet p-7">
        <h1 className="headline text-[30px]">Connect Supabase</h1>
        <p className="mt-3 text-[15.5px] leading-[1.55]">
          Curio can’t find its Supabase settings. Copy <code className="font-bold">client/.env.example</code> to{" "}
          <code className="font-bold">client/.env</code>, fill in your project URL and publishable key, then restart{" "}
          <code className="font-bold">npm run dev</code>.
        </p>
      </div>
    </div>
  );
}
