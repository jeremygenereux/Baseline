import { AvatarUpload } from "@/components/profile/avatar-upload";
import { GoalsEditor } from "@/components/profile/goals-editor";
import { ProfileForm } from "@/components/profile/profile-form";
import { Card, CardHeader } from "@/components/ui/card";
import { avatarUrl, loadGoals, loadProfile } from "@/lib/data/profile";
import { formatHeight } from "@/lib/units";
import { UnitsForm } from "@/components/profile/units-form";
import { loadBody } from "@/lib/data/body";
import { suggestAll } from "@/lib/rules/suggestions";

export const dynamic = "force-dynamic";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

function ageFrom(dob: string | null): number | null {
  if (!dob) return null;
  const birth = new Date(`${dob}T00:00:00Z`);
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < birth.getUTCDate())) age--;
  return age;
}

export default async function Profil() {
  const today = new Date().toLocaleDateString("en-CA");
  const [profile, goals, body] = await Promise.all([
    loadProfile(),
    loadGoals(),
    loadBody(today),
  ]);
  const url = await avatarUrl(profile);
  const age = ageFrom(profile.dob);

  // Les suggestions s'appuient sur les mesures réelles, pas sur des moyennes
  // de population : masse maigre mesurée si elle existe, sinon Mifflin-St Jeor.
  const suggestions = suggestAll({
    weightKg: body.weight7d,
    heightCm: profile.heightCm,
    ageYears: age,
    sex: profile.sex,
    activity: profile.activityLevel,
    leanMassKg: body.leanMass7d,
  });

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Mon profil</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {age != null ? `${age} ans` : "—"}
          {profile.heightCm ? ` · ${formatHeight(profile.heightCm, profile.units).text}` : ""}
          {profile.bloodType ? ` · ${profile.bloodType}` : ""}
        </p>
      </header>

      <Card>
        <CardHeader title="Photo" />
        <div className="p-5">
          <AvatarUpload url={url} initials={initialsOf(profile.fullName)} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Informations" />
        <div className="p-5">
          <ProfileForm profile={profile} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Unités et activité" aside="affichage seulement" />
        <div className="p-5">
          <UnitsForm
            units={profile.units}
            activityLevel={profile.activityLevel}
            sampleWeightKg={body.weight7d ?? 74.3}
            sampleHeightCm={profile.heightCm}
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Objectifs"
          aside={`${goals.filter((g) => g.active).length} actif${
            goals.filter((g) => g.active).length > 1 ? "s" : ""
          }`}
        />
        <div className="p-5">
          <GoalsEditor goals={goals} suggestions={suggestions} />
        </div>
      </Card>
    </main>
  );
}
