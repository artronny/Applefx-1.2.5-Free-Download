window.APPLEFX_DATA = {
  colorways: [
    { id: "blue", name: "Blue", label: "Blue · default", color: "#0a84ff", darkOnly: false, tint: null },
    { id: "orange", name: "Cosmic Orange", label: "Cosmic Orange · dark only", color: "#ff7a1a", darkOnly: true, tint: "#1f1916" },
    { id: "burgundy", name: "Burgundy", label: "Burgundy · dark only", color: "#b83358", darkOnly: true, tint: "#1e1619" },
    { id: "moonlight", name: "Moonlight", label: "Moonlight · dark only", color: "#6e8efb", darkOnly: true, tint: "#171a22" },
    { id: "sage", name: "Sage", label: "Sage · dark only", color: "#5fa87b", darkOnly: true, tint: "#161d19" },
    { id: "lavender", name: "Lavender", label: "Lavender · dark only", color: "#a57bff", darkOnly: true, tint: "#1b1822" },
    { id: "gold", name: "Gold", label: "Gold · dark only", color: "#e5b842", darkOnly: true, tint: "#1f1c15" }
  ],

  categories: {
    easing: {
      id: "easing",
      title: "EASING",
      count: 9,
      footerText: "Applies to the selected keyframes.",
      applyLabel: "Apply",
      sections: [
        {
          header: null,
          items: [
            { id: "apple-standard", name: "Apple Standard", desc: "Default UI motion", formula: "cubic-bezier(0.4, 0, 0.2, 1)", p: [0.4, 0, 0.2, 1] },
            { id: "emphasized", name: "Emphasized", desc: "Pronounced curve", formula: "cubic-bezier(0.2, 0, 0, 1)", p: [0.2, 0, 0, 1] },
            { id: "decelerated", name: "Decelerated", desc: "For entering elements", formula: "cubic-bezier(0, 0, 0.2, 1)", p: [0, 0, 0.2, 1] },
            { id: "accelerated", name: "Accelerated", desc: "For exiting elements", formula: "cubic-bezier(0.4, 0, 1, 1)", p: [0.4, 0, 1, 1] },
            { id: "spring-soft", name: "Spring · Soft", desc: "Gentle overshoot", formula: "spring(freq 3, damping 18)", p: [0.22, 1.15, 0.36, 1] },
            { id: "spring-bouncy", name: "Spring · Bouncy", desc: "Lively bounce", formula: "spring(freq 3, damping 8)", p: [0.34, 1.45, 0.45, 1] },
            { id: "snap", name: "Snap", desc: "Overshoot and settle", formula: "cubic-bezier(0.16, 1.4, 0.3, 1)", p: [0.16, 1.4, 0.3, 1] },
            { id: "anticipate", name: "Anticipate", desc: "Wind-up before motion", formula: "cubic-bezier(0.6, -0.3, 0.4, 1)", p: [0.6, -0.3, 0.4, 1] },
            { id: "bouncy", name: "Bouncy", desc: "Soft elastic feel", formula: "cubic-bezier(0.34, 1.56, 0.64, 1)", p: [0.34, 1.56, 0.64, 1] }
          ]
        }
      ]
    },

    text: {
      id: "text",
      title: "TEXT",
      count: 24,
      footerText: "2 text layers selected",
      applyLabel: "Apply",
      sections: [
        {
          header: "ANIMATE IN / OUT",
          items: [
            { id: "hero-reveal", name: "Hero Reveal", desc: "Scale + blur + opacity", mode: "scale" },
            { id: "slide-up", name: "Slide Up", desc: "Rise + fade per word", mode: "slide-up" },
            { id: "slide", name: "Slide", desc: "Slide by letter or word", mode: "slide-left" },
            { id: "scale-bounce", name: "Scale Bounce", desc: "Spring scale pop", mode: "bounce" },
            { id: "color-scale", name: "Color Scale", desc: "Colored scale + blur", mode: "color" },
            { id: "skew-color", name: "Skew Color", desc: "Skewed colored slide", mode: "skew" },
            { id: "word-stagger", name: "Word Stagger", desc: "Per-word slide + blur", mode: "slide-up" },
            { id: "letter-stagger", name: "Letter Stagger", desc: "Per-letter slide + scale", mode: "scale" },
            { id: "word-bounce", name: "Word Bounce", desc: "Per-word spring scale", mode: "bounce" },
            { id: "burst", name: "Burst", desc: "Word scale, letter blur", mode: "burst" },
            { id: "typewriter", name: "Typewriter", desc: "Letters one by one", mode: "typewriter" },
            { id: "bounce-up", name: "Bounce Up", desc: "Per-letter spring up", mode: "bounce-up" },
            { id: "bounce-rotate", name: "Bounce Rotate", desc: "Per-letter spin in", mode: "rotate" },
            { id: "soft-bounce", name: "Soft Bounce", desc: "Soft spring up", mode: "bounce-up" },
            { id: "iris", name: "Iris", desc: "Scale down + blur", mode: "iris" },
            { id: "number-counter", name: "Number Counter", desc: "Eased value tick", mode: "counter" },
            { id: "elastic-in", name: "Elastic In", desc: "Per-letter spring scale", mode: "bounce" },
            { id: "scramble", name: "Scramble", desc: "Decode from random", mode: "scramble" }
          ]
        },
        {
          header: "AMBIENT LOOPS",
          items: [
            { id: "drift", name: "Drift", desc: "Any layer · living drift", mode: "drift" },
            { id: "hover", name: "Hover", desc: "Any layer · smooth float", mode: "hover" },
            { id: "wiggle-letters", name: "Wiggle Letters", desc: "Per-element jitter", mode: "wiggle" },
            { id: "breathe", name: "Breathe", desc: "Rolling scale pulse", mode: "breathe" },
            { id: "sway", name: "Sway", desc: "Elements rock in place", mode: "sway" },
            { id: "wave", name: "Wave", desc: "Traveling wave", mode: "wave" }
          ]
        }
      ]
    },

    transitions: {
      id: "transitions",
      title: "TRANSITIONS",
      count: 12,
      footerText: "Move playhead to where the transition should start, then Apply.",
      applyLabel: "Apply",
      sections: [
        {
          header: "TRANSITIONS",
          items: [
            { id: "pop-in", name: "Pop In", desc: "Spring scale entrance", anim: "popIn" },
            { id: "zoom", name: "Zoom", desc: "Punchy scale in or out", anim: "zoom" },
            { id: "whip-pan", name: "Whip Pan", desc: "Blur entrance with a spring", anim: "whipPan" },
            { id: "spin-in", name: "Spin In", desc: "Spring scale + spin wobble", anim: "spinIn" },
            { id: "blur-trans", name: "Blur", desc: "Defocus in or out", anim: "blurTrans" },
            { id: "iris-trans", name: "Iris", desc: "Circular wipe", anim: "iris" }
          ]
        },
        {
          header: "STAGGER",
          items: [
            { id: "rise", name: "Rise", desc: "Fade up in sequence", anim: "rise" },
            { id: "drop", name: "Drop", desc: "Fall in with a bounce", anim: "drop" },
            { id: "pop", name: "Pop", desc: "Scale in one by one", anim: "popIn" },
            { id: "slide-trans", name: "Slide", desc: "Enter from the side", anim: "whipPan" },
            { id: "fade-trans", name: "Fade", desc: "Simple opacity cascade", anim: "blurTrans" }
          ]
        },
        {
          header: "CAROUSEL",
          items: [
            { id: "carousel", name: "Carousel", desc: "Loop layers around a path", anim: "carousel" }
          ]
        }
      ]
    },

    glass: {
      id: "glass",
      title: "GLASS",
      count: 3,
      footerText: "Main Comp · 1920×1080",
      applyLabel: "Insert",
      sections: [
        {
          header: null,
          items: [
            { id: "liquid-glass", name: "Liquid Glass", desc: "Refractive glass card" },
            { id: "colored-glass", name: "Colored Glass", desc: "Gradient glass plate" },
            { id: "glass-object", name: "Glass Object", desc: "Any layer becomes glass" }
          ]
        }
      ]
    },

    styles: {
      id: "styles",
      title: "STYLES",
      count: 9,
      footerText: "Applies effects / layer styles to the selected layers.",
      applyLabel: "Apply",
      sections: [
        {
          header: null,
          items: [
            { id: "soft-shadow", name: "Soft Shadow", desc: "Drop shadow" },
            { id: "glow", name: "Glow", desc: "Outer glow halo" },
            { id: "hairline", name: "Hairline", desc: "Crisp 1-2px stroke" },
            { id: "inner-highlight", name: "Inner Highlight", desc: "Inset top-light bevel" },
            { id: "light-sweep", name: "Light Sweep", desc: "Moving highlight pass" },
            { id: "display", name: "Display", desc: "Apple title typography" },
            { id: "chrome", name: "Chrome", desc: "Silver metallic gradient" },
            { id: "liquid-color", name: "Liquid Color", desc: "Shuffled liquid gradient" },
            { id: "anamorphic-streak", name: "Anamorphic Streak", desc: "Blue light streaks" }
          ]
        }
      ]
    },

    shakes: {
      id: "shakes",
      title: "SHAKES",
      count: 5,
      footerText: "Drop an adjustment layer at a scene cut, select it, then Apply.",
      applyLabel: "Apply",
      sections: [
        {
          header: null,
          items: [
            { id: "bump", name: "Bump", desc: "Vertical impact hit", badge: "Shake" },
            { id: "zoom-punch", name: "Zoom Punch", desc: "Scale hit + spin", badge: "Zoom" },
            { id: "whip-shake", name: "Whip", desc: "Horizontal whip + tilt", badge: "Whip" },
            { id: "slam", name: "Slam", desc: "Hard all-axis impact", badge: "Slam" },
            { id: "jitter", name: "Jitter", desc: "Fast tight rattle", badge: "Jitter" }
          ]
        }
      ]
    },

    expressions: {
      id: "expressions",
      title: "EXPRESSIONS",
      count: 11,
      footerText: "Applies to Position.",
      applyLabel: "Apply",
      sections: [
        {
          header: null,
          items: [
            {
              id: "exp-wiggle",
              name: "Wiggle",
              desc: "Shake on any property",
              badge: "wiggle(freq, amp, octaves)",
              code: `freq = 2;\namp = 30;\noctaves = 1;\nwiggle(freq, amp, octaves);`
            },
            {
              id: "exp-bounce",
              name: "Bounce",
              desc: "Bouncy interpolation",
              badge: "overshoot + settle",
              code: `// AppleFX · Bounce\n// The full expression is applied to your property in one click.`
            },
            {
              id: "exp-bounce-out",
              name: "Bounce Out",
              desc: "Bounce after last key",
              badge: "decay = 6; freq = 3",
              code: `// AppleFX · Bounce Out\n// The full expression is applied to your property in one click.`
            },
            {
              id: "exp-loop-out",
              name: "Loop Out",
              desc: "Cycle keyframes forever",
              badge: 'loopOut("cycle")',
              code: `loopOut("cycle");`
            },
            {
              id: "exp-random-seed",
              name: "Random Seed",
              desc: "Reproducible noise",
              badge: "seedRandom(index, true)",
              code: `seedRandom(index, true);\nrandom([0, 0], [100, 100]);`
            },
            {
              id: "exp-sine-wave",
              name: "Sine Wave",
              desc: "Smooth periodic motion",
              badge: "Math.sin(time * freq)",
              code: `freq = 2;\namp = 30;\nvalue + [0, Math.sin(time * freq * Math.PI * 2) * amp];`
            },
            {
              id: "exp-hover-float",
              name: "Hover Float",
              desc: "Apple-style icon hover",
              badge: "gentle float",
              code: `// AppleFX · Hover Float\n// The full expression is applied to your property in one click.`
            },
            {
              id: "exp-throw",
              name: "Throw",
              desc: "Throw and settle",
              badge: "inertia throw",
              code: `// AppleFX · Throw\n// The full expression is applied to your property in one click.`
            },
            {
              id: "exp-breathe",
              name: "Breathe",
              desc: "Soft scale pulse",
              badge: "scale pulse",
              code: `// AppleFX · Breathe\n// The full expression is applied to your property in one click.`
            },
            {
              id: "exp-auto-fade",
              name: "Auto-Fade",
              desc: "Fade at layer edges",
              badge: "inPoint / outPoint fade",
              code: `// AppleFX · Auto-Fade\n// The full expression is applied to your property in one click.`
            },
            {
              id: "exp-flicker",
              name: "Flicker",
              desc: "Random opacity strobe",
              badge: "Random opacity strobe",
              code: `// AppleFX · Flicker\n// The full expression is applied to your property in one click.`
            }
          ]
        }
      ]
    }
  }
};
