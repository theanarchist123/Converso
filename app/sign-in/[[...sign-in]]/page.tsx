'use client';

import { useSignIn, useUser } from '@clerk/nextjs';
import Image from 'next/image'
import Voiceprint from '@/components/brand/Voiceprint'
import Wordmark from '@/components/brand/Wordmark'
import Link from 'next/link'
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Page() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const { signIn, isLoading, setActive } = useSignIn();
    const { user, isLoaded } = useUser();
    const router = useRouter();

    // Check if user is banned - redirect to banned page immediately
    useEffect(() => {
        if (isLoaded && user) {
            const isBanned = (user.publicMetadata as any)?.status === 'banned';
            if (isBanned) {
                console.log('🚫 Banned user detected on sign-in page, redirecting to /banned');
                router.push('/banned');
            } else {
                // If logged in and not banned, redirect to app
                console.log('✅ User already logged in, redirecting to /app');
                router.push('/app');
            }
        }
    }, [user, isLoaded, router]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !password) return;
        
        try {
            const result = await signIn.create({
                identifier: email,
                password,
            });

            if (result.status === "complete") {
                await setActive({ session: result.createdSessionId });
                router.push('/app');
            }
        } catch (err: any) {
            console.error("Error during sign in:", err.errors ? err.errors[0].message : err);
        }
    };

    const handleCodeSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!verifyCode) return;

        try {
            const verification = await signIn.attemptFirstFactor({
                strategy: "email_code",
                code: verifyCode,
            });

            if (verification.status === "complete") {
                await setActive({ session: verification.createdSessionId });
                window.location.href = "/app"; // Redirect to app after successful verification
            }
        } catch (err: any) {
            console.error("Error verifying code:", err.errors ? err.errors[0].message : err);
        }
    };const handleEmailSignIn = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;
        
        try {
            await signIn.create({
                identifier: email,
                strategy: "email_code",
            });

            // Start the email code verification flow
            const startEmailCodeFactor = await signIn.prepareFirstFactor({
                strategy: "email_code",
                emailAddressId: signIn.supportedFirstFactors.find(
                    factor => factor.strategy === "email_code"
                )?.safeIdentifier!
            });

            // Prepare the verification
            if (startEmailCodeFactor) {
                console.log("Verification code sent to email");
            }
        } catch (err: any) {
            console.error("Error during sign in:", err.errors ? err.errors[0].message : err);
        }
    };
    return (
        <main className="grid min-h-[100svh] lg:grid-cols-2">
            <aside className="sleeve !rounded-none flex flex-col gap-16 p-10 max-lg:hidden" style={{ '--c': '#ff6a3d' } as React.CSSProperties}>
                <span aria-hidden="true" className="spin-slow pointer-events-none absolute -bottom-[22%] -right-[18%] w-[85%]">
                    <Voiceprint seed="Sign in" className="block w-full" />
                </span>
                <Link href="/marketing" aria-label="Converso home"><Wordmark className="[&>svg>circle:first-child]:fill-white" /></Link>
                <p className="font-wide relative max-w-[10ch] text-6xl leading-[0.95] xl:text-7xl">Learn it out loud.</p>
            </aside>
            <div className="flex items-center justify-center px-5 py-12">
            <div className="w-full max-w-[420px]">
                <div className="mb-8">
                    <Link href="/marketing" aria-label="Converso home" className="mb-10 inline-block lg:hidden"><Wordmark /></Link>
                    <h1 className="font-wide text-4xl">Sign in</h1>
                    <p className="mt-2 text-muted-foreground">Pick up the conversation where you left it.</p>
                </div>

                <div className="space-y-4">                    <button 
                        onClick={() => signIn.authenticateWithRedirect({
                            strategy: "oauth_google",
                            redirectUrl: "/",
                            redirectUrlComplete: "/"
                        })}
                        className="btn btn-line w-full"
                    >
                        <Image 
                            src="/icons/google.svg" 
                            alt="Google" 
                            width={20} 
                            height={20} 
                        />
                        Continue with Google
                    </button>

                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t"></div>
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span className="bg-background px-3 text-muted-foreground">or</span>
                        </div>
                    </div>                    <form onSubmit={handleSubmit}>
                        <div className="space-y-4">
                            <div>
                                <label className="field-label">
                                    Email Address
                                </label>
                                <input 
                                    type="email" 
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="field" 
                                    placeholder="Enter your email"
                                    required
                                />
                            </div>

                            <div>
                                <label className="field-label">
                                    Password
                                </label>
                                <input 
                                    type="password" 
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="field" 
                                    placeholder="Enter your password"
                                    required
                                />
                            </div>

                            <button 
                                type="submit"
                                disabled={isLoading || !email || !password}
                                className="btn btn-main w-full"
                            >
                                {isLoading ? 'Loading...' : 'Continue'}
                            </button>
                        </div>
                    </form>

                    <p className="text-center text-muted-foreground">
                        Don't have an account?{' '}
                        <Link href="/sign-up" className="font-semibold text-foreground underline underline-offset-4">
                            Sign up
                        </Link>
                    </p>
                </div>
            </div>
            </div>
        </main>
    )
}