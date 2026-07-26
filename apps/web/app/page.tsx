import Link from "next/link";

export default function Home() {
  return (
    <main style={{ padding: "2rem" }}>
      <h1>AquaGaming Demo</h1>
      <p>
        <Link href="/sign-in">Sign in</Link>
      </p>
    </main>
  );
}
