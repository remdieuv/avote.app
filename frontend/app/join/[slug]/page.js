import { JoinBootScreen } from "@/components/JoinBootScreen";
import { JoinDemoExperience } from "@/components/JoinDemoExperience";
import { JoinLiveHub } from "@/components/JoinLiveHub";

export default async function JoinEventPage({ params }) {
  const resolved = await params;
  const slugParam = resolved?.slug;
  const slug =
    typeof slugParam === "string" ? slugParam : slugParam?.[0] ?? null;

  if (!slug) {
    return (
      <main
        style={{
          minHeight: "100vh",
          padding: "1.5rem",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <p style={{ color: "#b91c1c" }}>Lien invalide.</p>
      </main>
    );
  }

  if (slug === "demo") {
    return <JoinDemoExperience />;
  }

  return (
    <>
      <JoinBootScreen />
      <JoinLiveHub slug={slug} />
    </>
  );
}
