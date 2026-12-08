function ModerniseExpression() {
  const [modern, setModern] = React.useState(false);
  const [disabled, setDisabled] = React.useState(false);
  const [count, setCount] = React.useState(0);
  const [width, setWidth] = React.useState(960);
  const [focused, setFocused] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);

  const containerRef = React.useRef(null);

  React.useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const measure = () => {
      setWidth(element.getBoundingClientRect().width);
    };

    measure();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(element);

      return () => observer.disconnect();
    }

    window.addEventListener("resize", measure);

    return () => {
      window.removeEventListener("resize", measure);
    };
  }, []);

  const mobile = width < 640;
  const compact = width < 900;
  const gap = mobile ? 14 : compact ? 12 : 16;

  // PLATFORM SEMANTIC TOKENS
  // All colour treatments derive from these aliases.

  const tokens = {
    surface: "var(--bg-surface, Canvas)",
    secondary: "var(--bg-subtle, Canvas)",
    text: "var(--text-primary, CanvasText)",
    muted: "var(--text-secondary, GrayText)",
    border: "var(--border-default, GrayText)",
    primary: "var(--text-accent, Highlight)",
    button: "var(--action-primary-bg, Highlight)",
    onPrimary: "var(--action-primary-text, HighlightText)",
    success: "var(--text-success, Highlight)",
    info: "var(--text-info, Highlight)",
    warning: "var(--text-warning, Highlight)",
    accent: "var(--text-accent, Highlight)"
  };

  const mix = (first, second, amount) =>
    `color-mix(in srgb, ${first} ${amount}%, ${second})`;

  const shadow = (amount) =>
    mix(tokens.text, "transparent", amount);

  const tint = (colour, amount = 8) =>
    mix(colour, tokens.surface, amount);

  const sourceColours = {
    markdown: tokens.info,
    figma: tokens.warning,
    storybook: tokens.accent,
    git: tokens.success
  };

  // SHARED STYLING

  const caption = {
    fontSize: 11,
    color: tokens.muted,
    lineHeight: 1.45
  };

  const recessed = {
    background: `linear-gradient(
      145deg,
      ${mix(tokens.secondary, tokens.text, 96)},
      ${tokens.secondary}
    )`,
    border: `1px solid ${tokens.border}`,
    borderRadius: 8,
    boxShadow: `
      inset 0 2px 5px ${shadow(5)},
      0 1px 0 ${mix(tokens.surface, "transparent", 70)}
    `,
    minWidth: 0
  };

  const panel = {
    position: "relative",
    background: `linear-gradient(
      155deg,
      ${tokens.surface},
      ${mix(tokens.surface, tokens.secondary, 75)}
    )`,
    border: `1px solid ${tokens.border}`,
    borderRadius: 14,
    padding: mobile ? 12 : compact ? 10 : 12,
    minWidth: 0,
    minHeight: 0,
    boxShadow: `
      0 2px 4px ${shadow(3)},
      0 7px 16px -5px ${shadow(12)},
      0 16px 28px -16px ${shadow(16)}
    `,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    boxSizing: "border-box",
    zIndex: 1
  };

  const control = {
    fontFamily: "inherit",
    fontSize: 11,
    color: tokens.text,
    background: tokens.surface,
    border: `1px solid ${tokens.border}`,
    borderRadius: 6,
    padding: "4px 8px",
    minHeight: 28,
    cursor: "pointer"
  };

  const previewButton = {
    background: modern
      ? `linear-gradient(
          155deg,
          ${mix(tokens.button, tokens.surface, 90)},
          ${tokens.button}
        )`
      : tokens.button,
    color: tokens.onPrimary,
    border: `1px solid ${tokens.button}`,
    borderRadius: modern ? 12 : 2,
    padding: modern ? "8px 20px" : "6px 14px",
    minHeight: 44,
    fontSize: 12,
    fontWeight: modern ? 600 : 400,
    fontFamily: "inherit",
    boxSizing: "border-box",
    boxShadow: modern
      ? `0 3px 6px ${mix(tokens.primary, "transparent", 18)}`
      : "none"
  };

  // REUSABLE TOOL ICONS

  const toolIcon = (name, colour) => (
    <div style={{
      width: 28,
      height: 28,
      flexShrink: 0,
      borderRadius: 8,
      display: "grid",
      placeItems: "center",
      background: `linear-gradient(
        145deg,
        ${tint(colour, 14)},
        ${tint(colour, 4)}
      )`,
      border: `1px solid ${mix(colour, tokens.border, 20)}`,
      boxShadow: `0 2px 4px ${shadow(6)}`,
      color: colour
    }}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {name === "markdown" && (
          <>
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M6 15V9l3 3 3-3v6M17 9v6m-2-2 2 2 2-2" />
          </>
        )}

        {name === "figma" && (
          <>
            <rect x="6" y="3" width="12" height="12" rx="2" />
            <path d="M12 3v12M6 9h12" />
            <path d="M6 15h6v3a3 3 0 1 1-6 0z" />
          </>
        )}

        {name === "storybook" && (
          <>
            <path d="M5 4l14-1v18L5 20z" />
            <path d="M14 4v5l2-1 2 1V4" />
            <path d="M9 14c0 2 5 2 5 0s-5-1-5-3 5-2 5 0" />
          </>
        )}

        {name === "git" && (
          <>
            <rect
              x="4"
              y="4"
              width="16"
              height="16"
              rx="2"
              transform="rotate(45 12 12)"
            />
            <path d="M9 7v10M9 10l6 5" />
            <circle cx="9" cy="7" r="1.5" />
            <circle cx="9" cy="17" r="1.5" />
            <circle cx="15" cy="15" r="1.5" />
          </>
        )}
      </svg>
    </div>
  );

  // REUSABLE PANEL HEADER

  const header = (
    name,
    description,
    icon,
    colour,
    changed
  ) => (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 6
    }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        minWidth: 0
      }}>
        {toolIcon(icon, colour)}

        <div>
          <div style={{
            fontSize: 13,
            fontWeight: 600,
            lineHeight: 1.2
          }}>
            {name}
          </div>

          <div style={{
            ...caption,
            fontSize: 10
          }}>
            {description}
          </div>
        </div>
      </div>

      <div style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        borderRadius: 5,
        background: changed
          ? tint(tokens.primary, 9)
          : tokens.secondary,
        color: changed
          ? tokens.primary
          : tokens.muted,
        padding: "3px 6px",
        fontSize: 9,
        fontWeight: 600,
        whiteSpace: "nowrap"
      }}>
        <span style={{
          display: "inline-block",
          width: 5,
          height: 5,
          borderRadius: "50%",
          background: changed
            ? tokens.primary
            : tokens.success
        }} />

        {changed ? "Updated" : "Preserved"}
      </div>
    </div>
  );

  // WINDOW CHROME

  const windowChrome = (title) => (
    <div style={{
      display: "flex",
      alignItems: "center",
      gap: 5,
      padding: "6px 8px",
      background: tokens.secondary,
      borderBottom: `1px solid ${tokens.border}`,
      borderRadius: "7px 7px 0 0"
    }}>
      {[0, 1, 2].map(i => (
        <span
          key={i}
          style={{
            width: 5,
            height: 5,
            borderRadius: "50%",
            background: tokens.muted,
            opacity: 0.35
          }}
        />
      ))}

      <span style={{
        fontSize: 9,
        color: tokens.muted,
        marginLeft: 4
      }}>
        {title}
      </span>
    </div>
  );

  const requirements = [
    ["Purpose", "Primary action"],
    ["Role", "Button"],
    ["Keyboard", "Enter / Space"],
    ["Name", "Required"],
    ["Focus", "Visible"],
    ["Disabled", "No activation"]
  ];

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        minWidth: 0,
        height: "auto",
        background: "transparent",
        color: tokens.text,
        fontFamily: "var(--font-family-body, sans-serif)",
        display: "flex",
        flexDirection: "column",
        gap: gap,
        boxSizing: "border-box"
      }}
    >

      {/* TITLE AND DIRECTION CONTROL */}

      <div style={{
        display: "flex",
        flexDirection: mobile ? "column" : "row",
        alignItems: mobile ? "stretch" : "center",
        justifyContent: "space-between",
        gap: 10
      }}>
        <div style={{
          fontSize: compact ? 14 : 16,
          fontWeight: 600,
          lineHeight: 1.3
        }}>
          Modernise the expression
        </div>

        <div
          role="group"
          aria-label="Visual direction"
          style={{
            display: "flex",
            padding: 4,
            gap: 4,
            background: tokens.secondary,
            border: `1px solid ${tokens.border}`,
            borderRadius: 10,
            boxShadow: `inset 0 2px 5px ${shadow(5)}`,
            flexShrink: 0
          }}
        >
          {["Legacy", "Modernised"].map((item, i) => {
            const selected = modern === (i === 1);

            return (
              <button
                key={item}
                type="button"
                aria-pressed={selected}
                onClick={() => setModern(i === 1)}
                style={{
                  flex: mobile ? 1 : "none",
                  border: selected
                    ? `1px solid ${tokens.border}`
                    : "1px solid transparent",
                  borderRadius: 6,
                  padding: "5px 14px",
                  minHeight: mobile ? 44 : 32,
                  background: selected
                    ? tokens.surface
                    : "transparent",
                  color: selected
                    ? tokens.primary
                    : tokens.muted,
                  boxShadow: selected
                    ? `0 2px 5px ${shadow(10)}`
                    : "none",
                  fontFamily: "inherit",
                  fontSize: 11,
                  fontWeight: selected ? 600 : 400,
                  cursor: "pointer"
                }}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN COMPOSITION */}

      <div style={{
        display: "grid",
        gridTemplateColumns: mobile
          ? "minmax(0, 1fr)"
          : "minmax(0, 1fr) minmax(0, 0.48fr) minmax(0, 1fr)",
        gridTemplateRows: mobile
          ? "auto"
          : "repeat(2, auto)",
        gridAutoRows: "auto",
        gap: gap,
        alignItems: "stretch",
        minHeight: 0,
        position: "relative",
        isolation: "isolate"
      }}>

        {/* MARKDOWN */}

        <div style={{
          ...panel,
          gridColumn: "1",
          gridRow: mobile ? "auto" : "1"
        }}>
          {header(
            "Markdown",
            "Component contract",
            "markdown",
            sourceColours.markdown,
            false
          )}

          <div style={{
            ...recessed,
            display: "flex",
            flexDirection: "column",
            flex: 1
          }}>
            {windowChrome("button.md")}

            <div style={{
              padding: "5px 9px 8px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center"
            }}>
              {requirements.map(([name, value], i) => (
                <div
                  key={name}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 4,
                    padding: "3px 0",
                    borderBottom:
                      i === requirements.length - 1
                        ? "none"
                        : `1px solid ${tokens.border}`,
                    fontSize: 10,
                    lineHeight: 1.4
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    {name}
                  </span>

                  <span style={{ color: tokens.muted }}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {!mobile && (
            <div style={{
              position: "absolute",
              right: -4,
              top: "50%",
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: tokens.surface,
              border: `2px solid ${sourceColours.markdown}`,
              boxShadow: `0 0 6px ${mix(
                sourceColours.markdown,
                "transparent",
                25
              )}`,
              boxSizing: "border-box"
            }} />
          )}
        </div>

        {/* FIGMA */}

        <div style={{
          ...panel,
          gridColumn: mobile ? "1" : "3",
          gridRow: mobile ? "auto" : "1",
          borderColor: modern
            ? mix(tokens.primary, tokens.border, 35)
            : tokens.border
        }}>
          {header(
            "Figma",
            "Visual intent",
            "figma",
            sourceColours.figma,
            modern
          )}

          <div style={{
            ...recessed,
            display: "flex",
            flexDirection: "column",
            flex: 1
          }}>
            {windowChrome("Primary button")}

            <div style={{
              position: "relative",
              display: "grid",
              placeItems: "center",
              minHeight: mobile ? 100 : 76,
              flex: 1,
              backgroundImage: `
                radial-gradient(
                  ${mix(tokens.muted, "transparent", 25)} 0.6px,
                  transparent 0.6px
                )
              `,
              backgroundSize: "12px 12px",
              borderRadius: "0 0 7px 7px"
            }}>

              <div style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: "50%",
                borderLeft: `1px dashed ${tokens.border}`
              }} />

              <div style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "50%",
                borderTop: `1px dashed ${tokens.border}`
              }} />

              <div style={{
                border: `1px solid ${tokens.primary}`,
                padding: 4,
                position: "relative",
                background: tokens.surface,
                boxShadow: `0 4px 12px ${shadow(8)}`
              }}>
                <div style={{
                  ...previewButton,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  Continue
                </div>

                {[
                  { top: -3, left: -3 },
                  { top: -3, right: -3 },
                  { bottom: -3, left: -3 },
                  { bottom: -3, right: -3 }
                ].map((position, i) => (
                  <span
                    key={i}
                    style={{
                      position: "absolute",
                      width: 5,
                      height: 5,
                      background: tokens.surface,
                      border: `1px solid ${tokens.primary}`,
                      ...position
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 5
          }}>
            {[
              ["Radius", modern ? "12 px" : "2 px"],
              ["Padding", modern ? "8 / 20" : "6 / 14"],
              ["Weight", modern ? "600" : "400"]
            ].map(([name, value]) => (
              <div
                key={name}
                style={{
                  background: modern
                    ? tint(tokens.primary, 5)
                    : tokens.secondary,
                  border: `1px solid ${tokens.border}`,
                  borderRadius: 5,
                  padding: "4px 6px"
                }}
              >
                <div style={{
                  ...caption,
                  fontSize: 9
                }}>
                  {name}
                </div>

                <div style={{
                  fontSize: 10,
                  fontWeight: 600,
                  color: modern
                    ? tokens.primary
                    : tokens.text
                }}>
                  {value}
                </div>
              </div>
            ))}
          </div>

          {!mobile && (
            <div style={{
              position: "absolute",
              left: -4,
              top: "50%",
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: tokens.surface,
              border: `2px solid ${sourceColours.figma}`,
              boxSizing: "border-box"
            }} />
          )}
        </div>

        {/* CANONICAL KNOWLEDGE HUB */}

        <div style={{
          gridColumn: mobile ? "1" : "2",
          gridRow: mobile ? "auto" : "1 / 3",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: mobile ? "14px 0" : 0,
          minWidth: 0,
          zIndex: 0
        }}>

          {/* Soft halo behind the hub */}

          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              width: mobile ? 200 : "190%",
              aspectRatio: "1",
              borderRadius: "50%",
              background: `radial-gradient(
                circle,
                ${mix(tokens.primary, "transparent", 10)},
                transparent 68%
              )`,
              pointerEvents: "none"
            }}
          />

          {/* Desktop connectors */}

          {!mobile && (
            <svg
              viewBox="0 0 100 200"
              preserveAspectRatio="none"
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                overflow: "visible",
                pointerEvents: "none"
              }}
            >
              {[
                {
                  d: "M-10 50 H12 Q28 50 28 70 V92 H44",
                  colour: sourceColours.markdown,
                  active: false
                },
                {
                  d: "M110 50 H88 Q72 50 72 70 V92 H56",
                  colour: sourceColours.figma,
                  active: modern
                },
                {
                  d: "M-10 150 H12 Q28 150 28 130 V108 H44",
                  colour: sourceColours.storybook,
                  active: modern
                },
                {
                  d: "M110 150 H88 Q72 150 72 130 V108 H56",
                  colour: sourceColours.git,
                  active: false
                }
              ].map((line, i) => (
                <g key={i}>
                  <path
                    d={line.d}
                    fill="none"
                    stroke={line.colour}
                    strokeWidth={line.active ? 6 : 4}
                    opacity={line.active ? 0.1 : 0.05}
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                  />

                  <path
                    d={line.d}
                    fill="none"
                    stroke={line.colour}
                    strokeWidth={line.active ? 2 : 1.25}
                    opacity={line.active ? 1 : 0.65}
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                  />
                </g>
              ))}
            </svg>
          )}

          {/* Layered system core */}

          <div style={{
            position: "relative",
            width: mobile ? 132 : "100%",
            maxWidth: 136,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            zIndex: 2
          }}>
            <div style={{
              position: "relative",
              width: "100%",
              paddingTop: "88%"
            }}>

              {/* Elevated rear platform */}

              <div style={{
                position: "absolute",
                width: "82%",
                height: "48%",
                top: "36%",
                left: "9%",
                borderRadius: 12,
                transform: "rotate(-12deg)",
                background: `linear-gradient(
                  145deg,
                  ${tint(tokens.primary, 16)},
                  ${tint(tokens.primary, 35)}
                )`,
                border: `1px solid ${mix(
                  tokens.primary,
                  tokens.border,
                  25
                )}`,
                boxShadow: `
                  0 7px 12px ${shadow(10)},
                  0 16px 20px -10px ${shadow(12)}
                `
              }} />

              {/* Middle platform */}

              <div style={{
                position: "absolute",
                width: "86%",
                height: "48%",
                top: "28%",
                left: "7%",
                borderRadius: 12,
                transform: "rotate(8deg)",
                background: `linear-gradient(
                  145deg,
                  ${tokens.surface},
                  ${tint(tokens.primary, 12)}
                )`,
                border: `1px solid ${tokens.border}`,
                boxShadow: `0 5px 10px ${shadow(9)}`
              }} />

              {/* Top surface */}

              <div style={{
                position: "absolute",
                width: "86%",
                height: "52%",
                top: "18%",
                left: "7%",
                borderRadius: 12,
                transform: "rotate(-4deg)",
                background: `linear-gradient(
                  145deg,
                  ${tokens.surface},
                  ${tokens.secondary}
                )`,
                border: `1px solid ${tokens.border}`,
                boxShadow: `
                  0 4px 8px ${shadow(8)},
                  inset 0 1px 0 ${tokens.surface}
                `,
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 5,
                padding: 7,
                boxSizing: "border-box"
              }}>
                {["Aa", "◈", "✓", "●", "▦", "↔"].map(
                  (symbol, i) => (
                    <div
                      key={i}
                      aria-hidden="true"
                      style={{
                        background: i === 2
                          ? tint(tokens.primary, 14)
                          : tokens.surface,
                        color: tokens.primary,
                        borderRadius: 4,
                        border: `1px solid ${tokens.border}`,
                        boxShadow: `0 2px 3px ${shadow(5)}`,
                        fontSize: compact ? 10 : 12,
                        fontWeight: 600,
                        display: "grid",
                        placeItems: "center"
                      }}
                    >
                      {symbol}
                    </div>
                  )
                )}
              </div>

              {/* Floating verification tile */}

              <div style={{
                position: "absolute",
                top: "0%",
                right: "2%",
                width: 32,
                height: 32,
                borderRadius: 9,
                background: `linear-gradient(
                  145deg,
                  ${tokens.surface},
                  ${tint(tokens.success, 14)}
                )`,
                border: `1px solid ${mix(
                  tokens.success,
                  tokens.border,
                  35
                )}`,
                boxShadow: `0 5px 12px ${shadow(12)}`,
                color: tokens.success,
                display: "grid",
                placeItems: "center",
                transform: "rotate(6deg)"
              }}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3l8 4v5c0 5-8 9-8 9s-8-4-8-9V7z" />
                  <path d="M8 12l3 3 5-6" />
                </svg>
              </div>
            </div>

            {/* Floating knowledge label */}

            <div style={{
              position: "relative",
              marginTop: -8,
              width: "100%",
              padding: "9px 5px",
              background: `linear-gradient(
                145deg,
                ${tokens.surface},
                ${tint(tokens.primary, 4)}
              )`,
              border: `1px solid ${tokens.border}`,
              borderRadius: 9,
              boxShadow: `
                0 3px 6px ${shadow(7)},
                0 10px 18px -6px ${shadow(13)}
              `,
              boxSizing: "border-box"
            }}>
              <div style={{
                fontSize: 11,
                fontWeight: 600,
                lineHeight: 1.3
              }}>
                Canonical knowledge
              </div>

              <div style={{
                fontSize: 9,
                color: tokens.success,
                marginTop: 4,
                fontWeight: 500
              }}>
                Contract preserved
              </div>
            </div>
          </div>
        </div>

        {/* STORYBOOK */}

        <div style={{
          ...panel,
          gridColumn: "1",
          gridRow: mobile ? "auto" : "2",
          borderColor: modern
            ? mix(tokens.primary, tokens.border, 35)
            : tokens.border
        }}>
          {header(
            "Storybook",
            "Behaviour and preview",
            "storybook",
            sourceColours.storybook,
            modern
          )}

          <div style={{
            ...recessed,
            flex: 1,
            display: "flex",
            flexDirection: "column"
          }}>
            {windowChrome("Interactive preview")}

            <div style={{
              display: "grid",
              placeItems: "center",
              minHeight: mobile ? 100 : 76,
              flex: 1,
              padding: 8,
              boxSizing: "border-box",
              background: `radial-gradient(
                ellipse at center,
                ${tokens.surface},
                transparent 90%
              )`
            }}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => setCount(n => n + 1)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                style={{
                  ...previewButton,
                  opacity: disabled ? 0.5 : 1,
                  cursor: disabled
                    ? "not-allowed"
                    : "pointer",
                  filter: hovered && !disabled
                    ? "brightness(0.94)"
                    : "none",
                  outline: focused && !disabled
                    ? `2px solid ${tokens.primary}`
                    : undefined,
                  outlineOffset: 3
                }}
              >
                Continue
              </button>
            </div>
          </div>

          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 6
          }}>
            <label style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: 11,
              minHeight: mobile ? 32 : 26,
              cursor: "pointer"
            }}>
              <input
                type="checkbox"
                checked={disabled}
                onChange={e => {
                  setDisabled(e.target.checked);
                  setFocused(false);
                  setHovered(false);
                }}
                style={{
                  accentColor: tokens.primary,
                  margin: 0
                }}
              />
              Disabled
            </label>

            <div
              aria-live="polite"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontSize: 10,
                color: tokens.muted
              }}
            >
              Activations

              <span style={{
                background: tint(tokens.primary, 8),
                color: tokens.primary,
                fontWeight: 600,
                fontVariantNumeric: "tabular-nums",
                borderRadius: 5,
                padding: "3px 6px"
              }}>
                {count}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCount(0)}
              style={{
                ...control,
                minHeight: mobile ? 32 : 26,
                fontSize: 10
              }}
            >
              Reset
            </button>
          </div>

          {!mobile && (
            <div style={{
              position: "absolute",
              right: -4,
              top: "50%",
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: tokens.surface,
              border: `2px solid ${sourceColours.storybook}`,
              boxSizing: "border-box"
            }} />
          )}
        </div>

        {/* GIT */}

        <div style={{
          ...panel,
          gridColumn: mobile ? "1" : "3",
          gridRow: mobile ? "auto" : "2"
        }}>
          {header(
            "Git",
            "Behavioural implementation",
            "git",
            sourceColours.git,
            false
          )}

          <div style={{
            ...recessed,
            flex: 1,
            display: "flex",
            flexDirection: "column"
          }}>
            {windowChrome("Button.tsx")}

            <div style={{
              display: "flex",
              alignItems: "stretch",
              padding: "7px 8px",
              gap: 8,
              flex: 1,
              boxSizing: "border-box"
            }}>

              {/* Code line numbers */}

              <div
                aria-hidden="true"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  fontFamily: "var(--font-family-mono, monospace)",
                  fontSize: 10,
                  lineHeight: 1.45,
                  color: tokens.muted,
                  opacity: 0.65,
                  textAlign: "right",
                  borderRight: `1px solid ${tokens.border}`,
                  paddingRight: 7
                }}
              >
                {[1, 2, 3, 4, 5, 6, 7].map(n => (
                  <span key={n}>{n}</span>
                ))}
              </div>

              <pre style={{
                margin: 0,
                fontSize: 10,
                fontFamily: "var(--font-family-mono, monospace)",
                lineHeight: 1.45,
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                color: tokens.text,
                minWidth: 0
              }}>
                <span style={{ color: tokens.primary }}>
                  {"<button\n"}
                </span>
                {"  type="}
                <span style={{ color: tokens.success }}>
                  {"\"button\"\n"}
                </span>
                {"  disabled={disabled}\n"}
                {"  onClick={handleAction}\n"}
                {">\n"}
                {"  Continue\n"}
                <span style={{ color: tokens.primary }}>
                  {"</button>"}
                </span>
              </pre>
            </div>
          </div>

          <div style={{
            ...caption,
            fontSize: 10
          }}>
            Same semantics and activation logic.
          </div>

          {!mobile && (
            <div style={{
              position: "absolute",
              left: -4,
              top: "50%",
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: tokens.surface,
              border: `2px solid ${sourceColours.git}`,
              boxSizing: "border-box"
            }} />
          )}
        </div>
      </div>

      {/* CLOSING STATEMENT */}

      <div
        aria-live="polite"
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 6,
          textAlign: "center",
          fontSize: 11,
          fontWeight: 500,
          lineHeight: 1.4,
          color: tokens.muted
        }}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke={tokens.success}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M8 12l3 3 5-6" />
        </svg>

        {modern
          ? "New expression. Established contract."
          : "Established expression. Established contract."}
      </div>
    </div>
  );
}
