'use client';

import { useSignUp, useUser } from '@clerk/nextjs';
import Image from 'next/image'
import Voiceprint from '@/components/brand/Voiceprint'
import Wordmark from '@/components/brand/Wordmark'
import Link from 'next/link'
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function Page() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [pendingVerification, setPendingVerification] = useState(false);
    const { signUp, setActive } = useSignUp();
    const { user, isLoaded } = useUser();
    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter();

    // Check if user is banned - redirect to banned page immediately
    useEffect(() => {
        if (isLoaded && user) {
            const isBanned = (user.publicMetadata as any)?.status === 'banned';
            if (isBanned) {
                console.log('🚫 Banned user detected on sign-up page, redirecting to /banned');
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
        
        // Basic validation
        if (!email || !password) {
            setError('Please fill in all required fields');
            return;
        }

        if (!signUp) {
            setError('Sign up is not initialized');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const result = await signUp.create({
                emailAddress: email,
                password: password
            });

            if (result.status === "complete") {
                await setActive({ session: result.createdSessionId });
                router.push('/app');
                return;
            }

            // Handle email verification
            if (result.status === "missing_requirements") {
                const missingFields = result.missingFields;
                console.log('Missing requirements:', missingFields);
                
                if (missingFields.includes("emailAddress" as any)) {
                    setError('Please enter a valid email address');
                } else if (missingFields.includes("password")) {
                    setError('Please enter a valid password');
                } else {
                    // Prepare for email verification
                    await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
                    setPendingVerification(true);
                    setError('Please check your email for a verification code.');
                }
            }

        } catch (err: any) {
            console.error("Error during sign up:", err);
            if (err.errors?.[0]?.message?.includes('email already exists')) {
                setError('This email address is already taken. Please try another one.');
            } else if (err.errors?.[0]?.message) {
                setError(err.errors[0].message);
            } else {
                setError('An error occurred during sign up. Please try again.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const verifyEmail = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!code) {
            setError('Please enter the verification code');
            return;
        }

        try {
            setIsLoading(true);
            const result = await signUp?.attemptEmailAddressVerification({
                code,
            });
            
            if (result?.status === "complete") {
                await setActive({ session: result.createdSessionId });
                router.push("/app");
            } else {
                setError("Error verifying email. Please try again.");
            }
        } catch (err: any) {
            setError(err.errors?.[0]?.message || "Error verifying email");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="grid min-h-[100svh] lg:grid-cols-2">
            <aside className="sleeve !rounded-none flex flex-col gap-16 p-10 max-lg:hidden" style={{ '--c': '#ff6a3d' } as React.CSSProperties}>
                <span aria-hidden="true" className="spin-slow pointer-events-none absolute -bottom-[22%] -right-[18%] w-[85%]">
                    <Voiceprint seed="Create your account" className="block w-full" />
                </span>
                <Link href="/marketing" aria-label="Converso home"><Wordmark className="[&>svg>circle:first-child]:fill-white" /></Link>
                <p className="font-wide relative max-w-[10ch] text-6xl leading-[0.95] xl:text-7xl">Learn it out loud.</p>
            </aside>
            <div className="flex items-center justify-center px-5 py-12">
            <div className="w-full max-w-[420px]">
                <div className="mb-8">
                    <Link href="/marketing" aria-label="Converso home" className="mb-10 inline-block lg:hidden"><Wordmark /></Link>
                    <h1 className="font-wide text-4xl">Create your account</h1>
                    <p className="mt-2 text-muted-foreground">Make a tutor and start talking.</p>
                </div>

                <div className="space-y-4">
                    {!pendingVerification ? (
                        <>
                            <button
                                onClick={() => signUp?.authenticateWithRedirect({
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
                            </div>

                            {error && (
                                <div className="notice mb-4">
                                    {error}
                                </div>
                            )}
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="field-label">
                                        Email Address
                                    </label>
                                    <input 
                                        type="email" 
                                        value={email}
                                        onChange={(e) => {
                                            setError('');
                                            setEmail(e.target.value);
                                        }}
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
                                        onChange={(e) => {
                                            setError('');
                                            setPassword(e.target.value);
                                        }}
                                        className="field" 
                                        placeholder="Create a password"
                                        required
                                    />
                                </div>

                                <button 
                                    type="submit"
                                    disabled={isLoading || !email || !password}
                                    className="btn btn-main w-full"
                                >
                                    {isLoading ? 'Creating account...' : 'Sign up'}
                                </button>
                            </form>
                        </>
                    ) : (
                        <form onSubmit={verifyEmail} className="space-y-4">
                            {error && (
                                <div className="notice mb-4">
                                    {error}
                                </div>
                            )}
                            <div>
                                <label className="field-label">
                                    Verification Code
                                </label>
                                <input 
                                    type="text"
                                    value={code}
                                    onChange={(e) => {
                                        setError('');
                                        setCode(e.target.value);
                                    }}
                                    className="field" 
                                    placeholder="Enter verification code"
                                    required
                                />
                            </div>

                            <button 
                                type="submit"
                                disabled={isLoading || !code}
                                className="btn btn-main w-full"
                            >
                                {isLoading ? 'Verifying...' : 'Verify Email'}
                            </button>
                        </form>
                    )}

                    <p className="text-center text-muted-foreground">
                        Already have an account?{' '}
                        <Link href="/sign-in" className="font-semibold text-foreground underline underline-offset-4">
                            Sign in
                        </Link>
                    </p>
                </div>
            </div>
            </div>
        </main>
    );
}