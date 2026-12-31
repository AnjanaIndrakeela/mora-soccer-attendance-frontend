"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { ErrorState } from "@/components/empty-state";
import { SelectField, TextField } from "@/components/form-fields";
import { AuthDivider, GoogleSignInButton, googleSignInEnabled } from "@/components/google-sign-in-button";
import { PlayerAvatar } from "@/components/player-avatar";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { errorMessage } from "@/lib/api";
import { FOOTBALL_POSITIONS, teamToday } from "@/lib/format";
import { shrinkPhoto } from "@/lib/image";
import { useGoogleRegister, useRegister } from "@/lib/queries";
import { AuthCard } from "../auth-card";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

const wholeNumber = (label: string, min: number, max: number, unit: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((v) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max, `Enter ${min}–${max} ${unit}`);

const profileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  indexNo: z.string().trim().min(1, "Index number is required").max(40),
  jerseyNumber: z
    .string()
    .trim()
    .min(1, "Jersey number is required")
    .regex(/^\d{1,3}$/, "Use a number from 0 to 999"),
  position: z.string().min(1, "Choose your playing position"),
  birthday: z
    .string()
    .min(1, "Birthday is required")
    .refine((d) => d < teamToday(), "Birthday must be in the past"),
  batch: z.string().trim().min(1, "Batch is required").max(40),
  heightCm: wholeNumber("Height", 100, 230, "cm"),
  weightKg: wholeNumber("Weight", 30, 180, "kg"),
  contactNo: z
    .string()
    .trim()
    .min(1, "Contact number is required")
    .max(200)
    .regex(/^[+\d][\d\s-]{6,}$/, "Enter a valid phone number"),
  faculty: z.string().trim().min(1, "Faculty is required").max(200),
  department: z.string().trim().min(1, "Department is required").max(200),
});
const schema = profileSchema
  .extend({
    email: z.email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, { message: "Passwords don't match", path: ["confirmPassword"] });
type Values = z.infer<typeof schema>;
const PROFILE_FIELDS = Object.keys(profileSchema.shape) as (keyof z.infer<typeof profileSchema>)[];

function RegisterForm() {
  const router = useRouter();
  const nextParam = useSearchParams().get("next");
  const next = nextParam?.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/dashboard";
  const registerUser = useRegister();
  const googleRegister = useGoogleRegister();
  const { register, handleSubmit, formState, trigger, getValues, control } = useForm<Values>({ resolver: zodResolver(schema) });
  const name = useWatch({ control, name: "name" });

  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.preview);
  }, [photo]);

  const pickPhoto = async (f: File | undefined) => {
    if (!f) return;
    if (!PHOTO_TYPES.includes(f.type)) return setPhotoError("Use a JPEG, PNG or WebP image.");
    if (f.size > MAX_PHOTO_BYTES) return setPhotoError("The photo must be 2 MB or smaller.");
    setPreparing(true);
    try {
      const file = await shrinkPhoto(f);
      setPhotoError(null);
      setPhoto({ file, preview: URL.createObjectURL(file) });
    } catch (err) {
      setPhotoError(errorMessage(err));
    } finally {
      setPreparing(false);
    }
  };
  /** The photo isn't a form field, so check it alongside the form's own validation. */
  const requirePhoto = () => {
    if (photo) return true;
    setPhotoError("A profile photo is required.");
    return false;
  };

  const profileForm = () => {
    const form = new FormData();
    for (const key of PROFILE_FIELDS) form.append(key, getValues(key).trim());
    form.append("profilePic", photo!.file);
    return form;
  };

  const onSubmit = ({ email, password }: Values) => {
    googleRegister.reset();
    if (!requirePhoto()) return;
    const form = profileForm();
    form.append("email", email);
    form.append("password", password);
    registerUser.mutate(form, { onSuccess: () => router.replace(next) });
  };
  // Google provides the email; the profile above still has to be filled in.
  const onGoogle = async (credential: string) => {
    registerUser.reset();
    const valid = await trigger(PROFILE_FIELDS, { shouldFocus: true });
    if (!requirePhoto() || !valid) return;
    const form = profileForm();
    form.append("credential", credential);
    googleRegister.mutate(form, { onSuccess: () => router.replace(next) });
  };
  const error = registerUser.error ?? googleRegister.error;
  const pending = preparing || registerUser.isPending || googleRegister.isPending;
  const e = formState.errors;

  return (
    <AuthCard
      title="Create your player account"
      description="Fill in your player profile. An admin confirms new accounts before you can see attendance and sessions."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup className="gap-4">
          {error && <ErrorState error={error} />}

          <div className="flex items-center gap-4">
            <PlayerAvatar player={{ name: name || "?", profilePicUrl: photo?.preview ?? null }} className="size-16" />
            <div className="flex flex-col gap-1">
              <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => fileInput.current?.click()}>
                <ImagePlus />
                {preparing ? "Preparing photo…" : photo ? "Change photo" : "Upload photo"}
              </Button>
              <p className={photoError ? "text-xs text-destructive" : "text-xs text-muted-foreground"} role={photoError ? "alert" : undefined}>
                {photoError ?? "A clear face photo. JPEG, PNG or WebP, up to 2 MB."}
              </p>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept={PHOTO_TYPES.join(",")}
              className="hidden"
              aria-label="Profile photo"
              onChange={(ev) => {
                pickPhoto(ev.target.files?.[0]);
                ev.target.value = "";
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="name" label="Full name" autoComplete="name" error={e.name} className="sm:col-span-2" {...register("name")} />
            <TextField id="indexNo" label="Index number" autoComplete="off" placeholder="e.g. 220123A" error={e.indexNo} {...register("indexNo")} />
            <TextField id="batch" label="Batch" placeholder="e.g. 22" error={e.batch} {...register("batch")} />
            <TextField id="jerseyNumber" label="Jersey number" inputMode="numeric" error={e.jerseyNumber} {...register("jerseyNumber")} />
            <SelectField id="position" label="Playing position" defaultValue="" error={e.position} {...register("position")}>
              <option value="" disabled>
                Choose a position
              </option>
              {FOOTBALL_POSITIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </SelectField>
            <TextField id="birthday" label="Birthday" type="date" max={teamToday()} error={e.birthday} {...register("birthday")} />
            <TextField id="contactNo" label="Contact number" type="tel" autoComplete="tel" placeholder="e.g. 077 123 4567" error={e.contactNo} {...register("contactNo")} />
            <TextField id="heightCm" label="Height (cm)" inputMode="numeric" error={e.heightCm} {...register("heightCm")} />
            <TextField id="weightKg" label="Weight (kg)" inputMode="numeric" error={e.weightKg} {...register("weightKg")} />
            <TextField id="faculty" label="Faculty" error={e.faculty} {...register("faculty")} />
            <TextField id="department" label="Department" error={e.department} {...register("department")} />
          </div>

          {googleSignInEnabled && (
            <>
              <GoogleSignInButton text="signup_with" onCredential={onGoogle} disabled={pending} />
              <AuthDivider />
            </>
          )}
          <TextField id="email" label="Email" type="email" autoComplete="email" error={e.email} {...register("email")} />
          <TextField id="password" label="Password" type="password" autoComplete="new-password" error={e.password} {...register("password")} />
          <TextField
            id="confirmPassword"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            error={e.confirmPassword}
            {...register("confirmPassword")}
          />
          <Button type="submit" size="lg" disabled={pending} onClick={() => !photo && requirePhoto()}>
            {registerUser.isPending ? "Creating account…" : "Sign up"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
              Log in
            </Link>
          </p>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
