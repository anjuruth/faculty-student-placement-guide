import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CampusPrep | Placement Preparation Portal",
  description:
    "A secure faculty and student portal for MCQ placement preparation.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
