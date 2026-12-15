import { ThemedLogoImage } from "./ThemedLogoImage";

export function LogoIcon({ imageUrl, forceDark = false }: { identity: "business" | "personal"; imageUrl: string; forceDark?: boolean }) {
  if (imageUrl) return <ThemedLogoImage variant="icon" src={imageUrl} width={30} height={30} alt="" forceDark={forceDark} />;
  return <span>Home</span>;
}
