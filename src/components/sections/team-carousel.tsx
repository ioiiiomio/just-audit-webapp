"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

export type CarouselMember = {
    id: string;
    name: string;
    position: string;
    bio: string;
    photoUrl: string | null;
};

const GAP = 16; // matches gap-4 on the track

export function TeamCarousel({
                                 heading,
                                 members,
                                 viewAllHref,
                                 viewAllLabel,
                                 readMoreLabel,
                                 closeLabel,
                             }: {
    heading: string;
    members: CarouselMember[];
    viewAllHref: string;
    viewAllLabel: string;
    readMoreLabel: string;
    closeLabel: string;
}) {
    const trackRef = useRef<HTMLUListElement>(null);
    const [selected, setSelected] = useState<CarouselMember | null>(null);
    const [canPrev, setCanPrev] = useState(false);
    const [canNext, setCanNext] = useState(false);

    const updateArrows = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        setCanPrev(el.scrollLeft > 4);
        setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }, []);

    useEffect(() => {
        const el = trackRef.current;
        if (!el) return;
        updateArrows();
        el.addEventListener("scroll", updateArrows, { passive: true });
        window.addEventListener("resize", updateArrows);
        return () => {
            el.removeEventListener("scroll", updateArrows);
            window.removeEventListener("resize", updateArrows);
        };
    }, [updateArrows]);

    const scroll = (dir: -1 | 1) => {
        const el = trackRef.current;
        if (!el) return;
        el.scrollBy({ left: dir * (el.clientWidth + GAP), behavior: "smooth" });
    };

    return (
        <div>
            {/* Header: centered heading, link on the right */}
            <div className="flex flex-col items-center gap-4 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-6">
                <div className="hidden md:block" aria-hidden />

                <h2 className="text-center font-heading text-3xl font-bold text-brand-green sm:text-4xl">
                    {heading}
                </h2>

                <Link
                    href={viewAllHref}
                    className="group inline-flex items-center gap-3 font-body text-sm text-brand-black transition-colors hover:text-brand-green md:justify-self-end"
                >
                    {viewAllLabel}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
            </div>

            <div className="mt-12 flex items-center gap-4">
                <NavButton dir="prev" disabled={!canPrev} onClick={() => scroll(-1)} />

                <ul
                    ref={trackRef}
                    className="flex min-w-0 flex-1 snap-x snap-mandatory gap-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                    {members.map((m) => (
                        <li
                            key={m.id}
                            className="shrink-0 basis-[85%] snap-start sm:basis-[calc((100%-1rem)/2)] lg:basis-[calc((100%-3rem)/4)]"
                        >
                            <button
                                type="button"
                                onClick={() => setSelected(m)}
                                aria-haspopup="dialog"
                                className="group flex h-full w-full flex-col rounded-xl border border-brand-black/10 bg-white p-4 text-left transition-shadow duration-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green"
                            >
                                <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-brand-beige">
                                    {m.photoUrl && (
                                        <Image
                                            src={m.photoUrl}
                                            alt={m.name}
                                            fill
                                            sizes="(min-width: 1024px) 270px, (min-width: 640px) 50vw, 85vw"
                                            className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                                        />
                                    )}
                                </div>

                                <div className="mt-4 flex flex-1 flex-col">
                                    <h3 className="font-heading text-lg font-bold leading-snug text-brand-green">
                                        {m.name}
                                    </h3>
                                    {m.position && (
                                        <p className="mt-1 font-label text-xs font-bold uppercase tracking-wide text-amber-700">
                                            {m.position}
                                        </p>
                                    )}
                                    {m.bio && (
                                        <>
                                            <p className="mt-3 line-clamp-3 whitespace-pre-line font-body text-sm text-brand-black/70">
                                                {m.bio}
                                            </p>
                                            <span className="mt-auto inline-flex items-center gap-2 pt-4 font-body text-sm font-medium text-brand-green">
                                                {readMoreLabel}
                                                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                                            </span>
                                        </>
                                    )}
                                </div>
                            </button>
                        </li>
                    ))}
                </ul>

                <NavButton dir="next" disabled={!canNext} onClick={() => scroll(1)} />
            </div>

            <MemberDialog member={selected} closeLabel={closeLabel} onClose={() => setSelected(null)} />
        </div>
    );
}

/** Full profile: large photo, name, position and the untruncated bio. */
function MemberDialog({
                          member,
                          closeLabel,
                          onClose,
                      }: {
    member: CarouselMember | null;
    closeLabel: string;
    onClose: () => void;
}) {
    return (
        <Dialog.Root open={member !== null} onOpenChange={(open) => !open && onClose()}>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
                <Dialog.Content
                    className="fixed left-1/2 top-1/2 z-50 grid max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl focus:outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:grid-cols-[240px_1fr] sm:gap-8 sm:p-8"
                >
                    {member && (
                        <>
                            <div className="relative mx-auto aspect-[4/5] w-48 overflow-hidden rounded-xl bg-brand-beige sm:w-full sm:self-start">
                                {member.photoUrl && (
                                    <Image
                                        src={member.photoUrl}
                                        alt={member.name}
                                        fill
                                        sizes="(min-width: 640px) 240px, 192px"
                                        className="object-cover object-top"
                                    />
                                )}
                            </div>

                            <div className="mt-6 min-w-0 sm:mt-0">
                                <Dialog.Title className="pr-8 font-heading text-2xl font-bold leading-snug text-brand-green">
                                    {member.name}
                                </Dialog.Title>
                                {member.position && (
                                    <p className="mt-2 font-label text-xs font-bold uppercase tracking-wide text-amber-700 sm:text-sm">
                                        {member.position}
                                    </p>
                                )}
                                <div className="mt-4 h-px w-12 bg-brand-green" />
                                <Dialog.Description asChild>
                                    <p className="mt-6 whitespace-pre-line font-body text-base leading-relaxed text-brand-black/80">
                                        {member.bio}
                                    </p>
                                </Dialog.Description>
                            </div>
                        </>
                    )}

                    <Dialog.Close
                        aria-label={closeLabel}
                        className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full text-brand-black/60 transition-colors hover:bg-brand-black/5 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green"
                    >
                        <X className="size-5" />
                    </Dialog.Close>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function NavButton({
                       dir,
                       disabled,
                       onClick,
                   }: {
    dir: "prev" | "next";
    disabled: boolean;
    onClick: () => void;
}) {
    const Icon = dir === "prev" ? ArrowLeft : ArrowRight;
    return (
        <button
            type="button"
            aria-label={dir === "prev" ? "Previous" : "Next"}
            disabled={disabled}
            onClick={onClick}
            className="hidden size-8 shrink-0 items-center justify-center rounded-full border border-brand-black/15 bg-white/60 text-brand-black transition-colors hover:border-brand-green hover:bg-brand-green hover:text-white disabled:pointer-events-none disabled:opacity-30 sm:flex"
        >
            <Icon className="size-4" />
        </button>
    );
}