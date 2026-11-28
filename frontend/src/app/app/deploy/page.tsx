import { DeployStudio } from "@/components/app/DeployStudio";
import { PageHeader } from "@/components/app/PageHeader";

export default function Deploy() {
  return (
    <div className="flex flex-col gap-6 lg:gap-7">
      <PageHeader kicker="Agents" title="Launch & deploy" sub="Pick a template, set its mandate, fund it. The mandate is enforced on Kaspa, not by the agent." />
      <DeployStudio />
    </div>
  );
}
