import { PageHeader } from "@/components/app/PageHeader";
import { Visualizer } from "@/components/app/Visualizer";

export default function VisualizerPage() {
  return (
    <div className="flex flex-col gap-6 lg:gap-7">
      <PageHeader kicker="Live map" title="Visualizer" sub="Every agent, its mandate and where its payments go. Click an agent to follow its money." />
      <Visualizer />
    </div>
  );
}
