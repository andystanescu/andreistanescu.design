import { ExperienceForm } from "@/components/admin/ExperienceForm/ExperienceForm";

export default function NewAboutExperiencePage() {
  return <ExperienceForm action="/api/admin/about-experiences" />;
}
