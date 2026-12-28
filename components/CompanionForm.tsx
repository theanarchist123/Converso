"use client"

import { z } from "zod"
import type { CSSProperties } from 'react'
import { useForm, type Control, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { subjects } from "@/constants";
import { createCompanion, type CompanionFormData } from "@/lib/actions/companion.client";
import { useRouter } from "next/navigation";
import Voiceprint from "@/components/brand/Voiceprint";
import { subjectLook } from "@/lib/subjects";

const formSchema = z.object({
    name: z.string().min(1, { message: 'Give your companion a name.' }),
    subject: z.string().min(1, { message: 'Pick a subject.' }),
    topic: z.string().min(1, { message: 'Say what you want to learn.' }),
    voice: z.string().min(1, { message: 'Pick a voice.' }),
    style: z.string().min(1, { message: 'Pick a style.' }),
    duration: z.coerce.number().min(1, { message: 'Enter at least 1 minute.' }),
})

type FormValues = z.infer<typeof formSchema>

function Choice({ control, name, label, options }: {
    control: Control<FormValues>;
    name: FieldPath<FormValues>;
    label: string;
    options: { value: string; label: string; color?: string }[];
}) {
    return (
        <FormField control={control} name={name} render={({ field }) => (
            <FormItem>
                <FormLabel className="field-label">{label}</FormLabel>
                <FormControl>
                    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
                        {options.map(option => (
                            <button key={option.value} type="button" role="radio" className="chip"
                                aria-checked={field.value === option.value} onClick={() => field.onChange(option.value)}
                                style={option.color ? { '--c': option.color, '--c-ink': '#17111d' } as CSSProperties : undefined}>
                                {option.label}
                            </button>
                        ))}
                    </div>
                </FormControl>
                <FormMessage />
            </FormItem>
        )} />
    )
}

const CompanionForm = ({ topic = '', subject = '' }: { topic?: string; subject?: string }) => {
    const router = useRouter();

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: { name: '', subject: subjects.includes(subject as never) ? subject : '', topic, voice: '', style: '', duration: 15 },
    })
    const values = form.watch();
    const look = subjectLook(values.subject);

    const onSubmit = async (values: FormValues) => {
        try {
            const companion = await createCompanion(values as CompanionFormData);
            if (companion) {
                router.push(`/companions/${companion.id}`);
            } else {
                console.log("Companion creation failed!!");
                router.push('/');
            }
        } catch (error) {
            console.error('Error creating companion:', error);
            router.push('/');
        }
    }

    return (
        <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
            <div>
                <h1 className="page-title">Press a new companion</h1>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="mt-10 grid gap-8">
                        <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="field-label">Name</FormLabel>
                                <FormControl><input className="field" placeholder="Sarthi" autoComplete="off" {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <Choice control={form.control} name="subject" label="Subject"
                            options={subjects.map(s => ({ value: s, label: subjectLook(s).label, color: subjectLook(s).color }))} />
                        <FormField control={form.control} name="topic" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="field-label">What do you want to learn?</FormLabel>
                                <FormControl><textarea className="field" placeholder="Derivatives and integrals" {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <div className="grid gap-8 sm:grid-cols-2">
                            <Choice control={form.control} name="voice" label="Voice"
                                options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} />
                            <Choice control={form.control} name="style" label="Style"
                                options={[{ value: 'casual', label: 'Casual' }, { value: 'formal', label: 'Formal' }]} />
                        </div>
                        <FormField control={form.control} name="duration" render={({ field }) => (
                            <FormItem>
                                <FormLabel className="field-label">Minutes per lesson</FormLabel>
                                <FormControl><input type="number" min={1} inputMode="numeric" className="field !w-32" {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <button type="submit" disabled={form.formState.isSubmitting} className="btn btn-lg btn-main">
                            {form.formState.isSubmitting ? 'Creating…' : 'Create companion'}
                        </button>
                    </form>
                </Form>
            </div>

            <div className="lg:sticky lg:top-24">
                <div className="sleeve aspect-square p-6 transition-[background-color] duration-500" style={{ '--c': look.color } as CSSProperties}>
                    <p className="font-semibold">{look.label} · {values.duration || 0} min</p>
                    <div className="spin-slow absolute left-[18%] top-[13%] w-[64%]">
                        <Voiceprint seed={`${values.name}${values.topic}`} subject={values.subject} className="block w-full" />
                    </div>
                    <div className="absolute inset-x-6 bottom-6">
                        <p className="font-wide break-words text-3xl leading-tight">
                            <span className="box-decoration-clone px-1 -mx-1" style={{ background: look.color }}>{values.name || 'Your companion'}</span>
                        </p>
                        {values.topic && (
                            <p className="mt-1 line-clamp-2 font-medium">
                                <span className="box-decoration-clone px-1 -mx-1" style={{ background: look.color }}>{values.topic}</span>
                            </p>
                        )}
                    </div>
                </div>
                <p className="mt-3 text-[0.95rem] text-muted-foreground">The grooves are drawn from the name and topic, so no two companions look alike.</p>
            </div>
        </div>
    )
}
export default CompanionForm
