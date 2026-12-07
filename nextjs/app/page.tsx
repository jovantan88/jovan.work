import { Barlow_Condensed } from "next/font/google";
import AsciiSite from "./components/ascii/AsciiSite";

const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-display",
  display: "swap",
});

export default function Home() {
  return <AsciiSite className={display.variable} />;
}
