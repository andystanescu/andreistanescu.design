const shapes = [
    // House, heart, star, arrow and lightbulb: deliberately simple silhouettes.
    [{ x: 55, y: 170 }, { x: 182, y: 65 }, { x: 310, y: 170 }, { x: 280, y: 170 }, { x: 280, y: 290 }, { x: 85, y: 290 }, { x: 85, y: 170 }],
    Array.from({ length: 72 }, (_, i) => { const t = i * Math.PI * 2 / 72; return { x: 182 + 8.1 * 16 * Math.sin(t) ** 3, y: 178 - 8.1 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) }; }),
    Array.from({ length: 10 }, (_, i) => { const angle = -Math.PI / 2 + i * Math.PI / 5; const radius = i % 2 ? 58 : 135; return { x: 182 + Math.cos(angle) * radius, y: 183 + Math.sin(angle) * radius }; }),
    [{ x: 48, y: 145 }, { x: 205, y: 145 }, { x: 205, y: 80 }, { x: 317, y: 182 }, { x: 205, y: 284 }, { x: 205, y: 219 }, { x: 48, y: 219 }],
    [{ x: 135, y: 235 }, { x: 130, y: 214 }, { x: 105, y: 185 }, { x: 95, y: 153 }, { x: 101, y: 119 }, { x: 120, y: 91 }, { x: 148, y: 74 }, { x: 182, y: 68 }, { x: 216, y: 74 }, { x: 244, y: 91 }, { x: 263, y: 119 }, { x: 269, y: 153 }, { x: 259, y: 185 }, { x: 234, y: 214 }, { x: 229, y: 235 }, { x: 221, y: 245 }, { x: 221, y: 275 }, { x: 207, y: 287 }, { x: 157, y: 287 }, { x: 143, y: 275 }, { x: 143, y: 245 }],
].map((outline) => [outline]);
const circle = (x, y, radius, count = 20) => Array.from({ length: count }, (_, i) => ({ x: x + Math.cos(i * Math.PI * 2 / count) * radius, y: y + Math.sin(i * Math.PI * 2 / count) * radius }));
// Separate outlines allow the network nodes and the cog's centre to stay distinct.
const networkNodes = [{ x: 182, y: 182 }, { x: 86, y: 90 }, { x: 278, y: 90 }, { x: 86, y: 274 }, { x: 278, y: 274 }];
shapes.push([
    ...networkNodes.map(({ x, y }) => circle(x, y, 24)),
    ...networkNodes.slice(1).map((node) => [networkNodes[0], node]),
]);
const moonOuter = Array.from({ length: 33 }, (_, i) => { const angle = (-70 - 220 * i / 32) * Math.PI / 180; return { x: 175 + 130 * Math.cos(angle), y: 182 + 130 * Math.sin(angle) }; });
const moonStart = moonOuter[moonOuter.length - 1], moonEnd = moonOuter[0];
const moonInner = Array.from({ length: 25 }, (_, i) => { const t = i / 24; return { x: (1 - t) ** 2 * moonStart.x + 2 * (1 - t) * t * 105 + t * t * moonEnd.x, y: (1 - t) ** 2 * moonStart.y + 2 * (1 - t) * t * 182 + t * t * moonEnd.y }; });
shapes.push([[...moonOuter, ...moonInner]]);
shapes.push([
    Array.from({ length: 32 }, (_, i) => { const angle = -Math.PI / 2 + i * Math.PI / 16; const radius = i % 4 === 1 || i % 4 === 2 ? 135 : 108; return { x: 182 + Math.cos(angle) * radius, y: 182 + Math.sin(angle) * radius }; }),
    circle(182, 182, 48),
]);
function sampleOutline(points, count) {
    const lengths = points.map((point, i) => Math.hypot(points[(i + 1) % points.length].x - point.x, points[(i + 1) % points.length].y - point.y));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    return Array.from({ length: count }, (_, i) => {
        let distance = total * i / count;
        let segment = 0;
        while (segment < lengths.length - 1 && distance > lengths[segment])
            distance -= lengths[segment++];
        const from = points[segment], to = points[(segment + 1) % points.length];
        const t = lengths[segment] ? distance / lengths[segment] : 0;
        return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    });
}
function vertices(path) {
    let x = 0, y = 0;
    const points = [];
    const tokens = path.match(/[MLHVZ][^MLHVZ]*/gi) ?? [];
    for (const token of tokens) {
        const command = token[0].toUpperCase();
        const values = token.slice(1).trim().split(/[\s,]+/).filter(Boolean).map(Number);
        if (command === "M" || command === "L")
            [x, y] = values;
        else if (command === "H")
            x = values[0];
        else if (command === "V")
            y = values[0];
        else
            continue;
        points.push({ x, y });
    }
    return { points, closed: /z/i.test(path) };
}
function LatticeFormations({ children }) {
    const ref = useRef(null);
    useEffect(() => {
        const container = ref.current;
        const svg = container?.querySelector("svg");
        if (!container || !svg)
            return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const dots = Array.from(svg.querySelectorAll("path[fill]")).map((element) => {
            const box = element.getBBox();
            return { element, base: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, x: 0, y: 0 };
        });
        if (!dots.length)
            return;
        const edges = Array.from(svg.querySelectorAll("path[stroke]:not([fill])")).map((element) => {
            const original = element.getAttribute("d") ?? "";
            const parsed = vertices(original);
            return { element, original, closed: parsed.closed, vertices: parsed.points.map((point) => {
                    let nearest;
                    let distance = 2;
                    for (const dot of dots) {
                        const d = Math.hypot(dot.base.x - point.x, dot.base.y - point.y);
                        if (d <= distance) {
                            distance = d;
                            nearest = dot;
                        }
                    }
                    return nearest ?? point;
                }) };
        });
        const formations = shapes.map((shape) => {
            const available = [...dots];
            // Keep a quarter of the dots independent of each silhouette.
            const totalCount = Math.ceil(dots.length * 0.75);
            const lengths = shape.map((path) => path.reduce((sum, point, i) => sum + Math.hypot(path[(i + 1) % path.length].x - point.x, path[(i + 1) % path.length].y - point.y), 0));
            const totalLength = lengths.reduce((sum, length) => sum + length, 0);
            const allocations = lengths.map((length) => Math.floor(totalCount * length / totalLength));
            for (let i = 0, remaining = totalCount - allocations.reduce((sum, count) => sum + count, 0); i < remaining; i++)
                allocations[i % allocations.length]++;
            return shape.flatMap((path, pathIndex) => sampleOutline(path, allocations[pathIndex]).map((point, pointIndex) => ({ point, startsPath: pointIndex === 0 }))).map(({ point, startsPath }) => {
                let closest = 0;
                for (let i = 1; i < available.length; i++)
                    if (Math.hypot(available[i].base.x - point.x, available[i].base.y - point.y) < Math.hypot(available[closest].base.x - point.x, available[closest].base.y - point.y))
                        closest = i;
                return { dot: available.splice(closest, 1)[0], point, startsPath };
            });
        });
        const outline = document.createElementNS("http://www.w3.org/2000/svg", "path");
        outline.setAttribute("fill", "none");
        outline.setAttribute("stroke", "currentColor");
        outline.setAttribute("stroke-width", "1");
        outline.setAttribute("stroke-linejoin", "round");
        outline.style.pointerEvents = "none";
        svg.insertBefore(outline, svg.firstChild);
        const transitionDuration = 7000;
        const staggerDuration = 3800;
        const cycle = transitionDuration + 1000; // A full second once every dot is in position.
        const firstShape = Math.floor(Math.random() * formations.length);
        const targets = formations.map((formation) => new Map(formation.map(({ dot, point }) => [dot, point])));
        const drift = new Map(dots.map((dot) => [dot, { phaseX: Math.random() * Math.PI * 2, phaseY: Math.random() * Math.PI * 2, speedX: 0.25 + Math.random() * 0.25, speedY: 0.25 + Math.random() * 0.25, amplitudeX: 12 + Math.random() * 12, amplitudeY: 12 + Math.random() * 12, stagger: Math.random() }]));
        let start = performance.now(), pausedAt = 0, frame = 0;
        let dragged = null, pointerId = null;
        let pending = null;
        let restoring = false, snapshot = [], dragPoint = null;
        let recoilDot = null, velocityX = 0, velocityY = 0;
        let lastShape = firstShape, lastAmount = reduced ? 1 : 0;
        function render(shapeIndex, amount) {
            const formation = formations[shapeIndex];
            for (const dot of dots)
                dot.element.style.transform = `translate(${dot.x.toFixed(2)}px, ${dot.y.toFixed(2)}px)`;
            for (const edge of edges) {
                edge.element.style.opacity = String(1 - amount * 0.9);
                if (edge.vertices.length)
                    edge.element.setAttribute("d", edge.vertices.map((vertex, i) => `${i ? "L" : "M"}${("base" in vertex ? vertex.base.x + vertex.x : vertex.x).toFixed(2)} ${("base" in vertex ? vertex.base.y + vertex.y : vertex.y).toFixed(2)}`).join(" ") + (edge.closed ? " Z" : ""));
            }
            outline.style.opacity = String(Math.max(0, (amount - 0.35) / 0.65) * 0.75);
            outline.setAttribute("d", formation.map(({ dot, startsPath }, i) => `${startsPath ? (i ? "Z M" : "M") : "L"}${(dot.base.x + dot.x).toFixed(2)} ${(dot.base.y + dot.y).toFixed(2)}`).join(" ") + " Z");
        }
        function position(e) {
            const box = svg.getBoundingClientRect();
            return box.width && box.height ? { x: (e.clientX - box.left) * 365 / box.width, y: (e.clientY - box.top) * 365 / box.height } : null;
        }
        function beginDrag(dot, id, point) {
            snapshot = dots.map((item) => ({ x: item.x, y: item.y }));
            dragged = dot;
            pointerId = id;
            dragPoint = point;
            restoring = false;
            pausedAt = performance.now();
            container.setPointerCapture(id);
            container.classList.add("lattice-grabbing");
            if (reduced && !frame)
                frame = requestAnimationFrame(tick);
        }
        function down(e) {
            const point = position(e);
            if (!point)
                return;
            let nearest = null, distance = 16;
            for (const dot of dots) {
                const d = Math.hypot(dot.base.x + dot.x - point.x, dot.base.y + dot.y - point.y);
                if (d <= distance) {
                    distance = d;
                    nearest = dot;
                }
            }
            if (!nearest)
                return;
            if (e.pointerType === "touch") {
                pending = { dot: nearest, id: e.pointerId, x: e.clientX, y: e.clientY };
                return;
            }
            beginDrag(nearest, e.pointerId, point);
            e.preventDefault();
        }
        function move(e) {
            if (pending && pending.id === e.pointerId) {
                const dx = e.clientX - pending.x, dy = e.clientY - pending.y;
                if (Math.hypot(dx, dy) < 8)
                    return;
                if (Math.abs(dy) >= Math.abs(dx)) {
                    pending = null;
                    return;
                }
                const point = position(e);
                if (!point)
                    return;
                beginDrag(pending.dot, e.pointerId, point);
                pending = null;
                e.preventDefault();
            }
            if (dragged && pointerId === e.pointerId)
                dragPoint = position(e);
        }
        function release(e) {
            if (pending?.id === e.pointerId)
                pending = null;
            if (!dragged || pointerId !== e.pointerId)
                return;
            recoilDot = dragged;
            dragged = null;
            pointerId = null;
            dragPoint = null;
            velocityX = 0;
            velocityY = 0;
            if (reduced) {
                dots.forEach((dot, i) => { dot.x = snapshot[i].x; dot.y = snapshot[i].y; });
                recoilDot = null;
                restoring = false;
                render(lastShape, lastAmount);
            }
            else
                restoring = true;
            container.classList.remove("lattice-grabbing");
            if (container.hasPointerCapture(e.pointerId))
                container.releasePointerCapture(e.pointerId);
        }
        function tick(now) {
            frame = 0;
            if (dragged && dragPoint) {
                dragged.x += (dragPoint.x - dragged.base.x - dragged.x) * 0.35;
                dragged.y += (dragPoint.y - dragged.base.y - dragged.y) * 0.35;
            }
            else if (restoring) {
                const index = recoilDot ? dots.indexOf(recoilDot) : -1;
                if (recoilDot && index >= 0) {
                    velocityX = (velocityX + (snapshot[index].x - recoilDot.x) * 0.16) * 0.76;
                    velocityY = (velocityY + (snapshot[index].y - recoilDot.y) * 0.16) * 0.76;
                    recoilDot.x += velocityX;
                    recoilDot.y += velocityY;
                }
                if (!recoilDot || index < 0 || (Math.hypot(snapshot[index].x - recoilDot.x, snapshot[index].y - recoilDot.y) < 0.1 && Math.hypot(velocityX, velocityY) < 0.1)) {
                    dots.forEach((dot, i) => { dot.x = snapshot[i].x; dot.y = snapshot[i].y; });
                    recoilDot = null;
                    restoring = false;
                    start += now - pausedAt;
                }
            }
            else if (!reduced) {
                const elapsed = Math.max(0, now - start), phase = elapsed % cycle;
                const iteration = Math.floor(elapsed / cycle);
                const nextShape = (firstShape + iteration) % formations.length;
                const previousShape = iteration ? (nextShape + formations.length - 1) % formations.length : null;
                // Fade each outline only while its dots are close enough to read as a shape.
                if (previousShape !== null && phase < 1000) {
                    lastShape = previousShape;
                    lastAmount = 1 - phase / 1000;
                }
                else {
                    lastShape = nextShape;
                    lastAmount = Math.min(1, Math.max(0, (phase - (transitionDuration - 1000)) / 1000));
                }
                for (const dot of dots) {
                    const motion = drift.get(dot);
                    const driftX = Math.sin(elapsed / 1000 * motion.speedX + motion.phaseX) * motion.amplitudeX;
                    const driftY = Math.cos(elapsed / 1000 * motion.speedY + motion.phaseY) * motion.amplitudeY;
                    const from = previousShape === null ? undefined : targets[previousShape].get(dot);
                    const to = targets[nextShape].get(dot);
                    const delay = ((motion.stagger + iteration * 0.381966) % 1) * staggerDuration;
                    const raw = Math.min(1, Math.max(0, (phase - delay) / (transitionDuration - staggerDuration)));
                    const progress = raw * raw * (3 - 2 * raw);
                    const fromX = from ? from.x - dot.base.x : driftX;
                    const fromY = from ? from.y - dot.base.y : driftY;
                    const toX = to ? to.x - dot.base.x : driftX;
                    const toY = to ? to.y - dot.base.y : driftY;
                    dot.x = fromX + (toX - fromX) * progress;
                    dot.y = fromY + (toY - fromY) * progress;
                }
            }
            render(lastShape, lastAmount);
            if (!reduced || dragged || restoring)
                frame = requestAnimationFrame(tick);
        }
        if (reduced) {
            for (const dot of dots) {
                const motion = drift.get(dot);
                dot.x = Math.sin(motion.phaseX) * motion.amplitudeX;
                dot.y = Math.cos(motion.phaseY) * motion.amplitudeY;
            }
            for (const { dot, point } of formations[firstShape]) {
                dot.x = point.x - dot.base.x;
                dot.y = point.y - dot.base.y;
            }
            render(firstShape, 1);
        }
        else
            frame = requestAnimationFrame(tick);
        container.addEventListener("pointerdown", down);
        container.addEventListener("pointermove", move);
        container.addEventListener("pointerup", release);
        container.addEventListener("pointercancel", release);
        return () => {
            cancelAnimationFrame(frame);
            container.removeEventListener("pointerdown", down);
            container.removeEventListener("pointermove", move);
            container.removeEventListener("pointerup", release);
            container.removeEventListener("pointercancel", release);
            for (const dot of dots)
                dot.element.style.transform = "";
            for (const edge of edges) {
                edge.element.setAttribute("d", edge.original);
                edge.element.style.opacity = "";
            }
            outline.remove();
            container.classList.remove("lattice-grabbing");
        };
    }, []);
    return <div ref={ref} className={"live-lattice"}>{children}</div>;
}

const latticeSvg = "<svg width=\"365\" height=\"365\" viewBox=\"0 0 365 365\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\">\r\n<path d=\"M24 27C25.6569 27 27 25.6569 27 24C27 22.3431 25.6569 21 24 21C22.3431 21 21 22.3431 21 24C21 25.6569 22.3431 27 24 27Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M68 27C69.6569 27 71 25.6569 71 24C71 22.3431 69.6569 21 68 21C66.3431 21 65 22.3431 65 24C65 25.6569 66.3431 27 68 27Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M112 27C113.657 27 115 25.6569 115 24C115 22.3431 113.657 21 112 21C110.343 21 109 22.3431 109 24C109 25.6569 110.343 27 112 27Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M156 27C157.657 27 159 25.6569 159 24C159 22.3431 157.657 21 156 21C154.343 21 153 22.3431 153 24C153 25.6569 154.343 27 156 27Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M200 27C201.657 27 203 25.6569 203 24C203 22.3431 201.657 21 200 21C198.343 21 197 22.3431 197 24C197 25.6569 198.343 27 200 27Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M244 27C245.657 27 247 25.6569 247 24C247 22.3431 245.657 21 244 21C242.343 21 241 22.3431 241 24C241 25.6569 242.343 27 244 27Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M288 27C289.657 27 291 25.6569 291 24C291 22.3431 289.657 21 288 21C286.343 21 285 22.3431 285 24C285 25.6569 286.343 27 288 27Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M332 27C333.657 27 335 25.6569 335 24C335 22.3431 333.657 21 332 21C330.343 21 329 22.3431 329 24C329 25.6569 330.343 27 332 27Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M24 71C25.6569 71 27 69.6569 27 68C27 66.3431 25.6569 65 24 65C22.3431 65 21 66.3431 21 68C21 69.6569 22.3431 71 24 71Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M68 71C69.6569 71 71 69.6569 71 68C71 66.3431 69.6569 65 68 65C66.3431 65 65 66.3431 65 68C65 69.6569 66.3431 71 68 71Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M112 71C113.657 71 115 69.6569 115 68C115 66.3431 113.657 65 112 65C110.343 65 109 66.3431 109 68C109 69.6569 110.343 71 112 71Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M156 71C157.657 71 159 69.6569 159 68C159 66.3431 157.657 65 156 65C154.343 65 153 66.3431 153 68C153 69.6569 154.343 71 156 71Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M200 71C201.657 71 203 69.6569 203 68C203 66.3431 201.657 65 200 65C198.343 65 197 66.3431 197 68C197 69.6569 198.343 71 200 71Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M244 71C245.657 71 247 69.6569 247 68C247 66.3431 245.657 65 244 65C242.343 65 241 66.3431 241 68C241 69.6569 242.343 71 244 71Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M288 71C289.657 71 291 69.6569 291 68C291 66.3431 289.657 65 288 65C286.343 65 285 66.3431 285 68C285 69.6569 286.343 71 288 71Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M332 71C333.657 71 335 69.6569 335 68C335 66.3431 333.657 65 332 65C330.343 65 329 66.3431 329 68C329 69.6569 330.343 71 332 71Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M24 115C25.6569 115 27 113.657 27 112C27 110.343 25.6569 109 24 109C22.3431 109 21 110.343 21 112C21 113.657 22.3431 115 24 115Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M68 115C69.6569 115 71 113.657 71 112C71 110.343 69.6569 109 68 109C66.3431 109 65 110.343 65 112C65 113.657 66.3431 115 68 115Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M112 115C113.657 115 115 113.657 115 112C115 110.343 113.657 109 112 109C110.343 109 109 110.343 109 112C109 113.657 110.343 115 112 115Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M156 115C157.657 115 159 113.657 159 112C159 110.343 157.657 109 156 109C154.343 109 153 110.343 153 112C153 113.657 154.343 115 156 115Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M200 115C201.657 115 203 113.657 203 112C203 110.343 201.657 109 200 109C198.343 109 197 110.343 197 112C197 113.657 198.343 115 200 115Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M244 115C245.657 115 247 113.657 247 112C247 110.343 245.657 109 244 109C242.343 109 241 110.343 241 112C241 113.657 242.343 115 244 115Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M288 115C289.657 115 291 113.657 291 112C291 110.343 289.657 109 288 109C286.343 109 285 110.343 285 112C285 113.657 286.343 115 288 115Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M332 115C333.657 115 335 113.657 335 112C335 110.343 333.657 109 332 109C330.343 109 329 110.343 329 112C329 113.657 330.343 115 332 115Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M24 159C25.6569 159 27 157.657 27 156C27 154.343 25.6569 153 24 153C22.3431 153 21 154.343 21 156C21 157.657 22.3431 159 24 159Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M68 159C69.6569 159 71 157.657 71 156C71 154.343 69.6569 153 68 153C66.3431 153 65 154.343 65 156C65 157.657 66.3431 159 68 159Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M112 159C113.657 159 115 157.657 115 156C115 154.343 113.657 153 112 153C110.343 153 109 154.343 109 156C109 157.657 110.343 159 112 159Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M156 159C157.657 159 159 157.657 159 156C159 154.343 157.657 153 156 153C154.343 153 153 154.343 153 156C153 157.657 154.343 159 156 159Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M200 159C201.657 159 203 157.657 203 156C203 154.343 201.657 153 200 153C198.343 153 197 154.343 197 156C197 157.657 198.343 159 200 159Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M244 159C245.657 159 247 157.657 247 156C247 154.343 245.657 153 244 153C242.343 153 241 154.343 241 156C241 157.657 242.343 159 244 159Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M288 159C289.657 159 291 157.657 291 156C291 154.343 289.657 153 288 153C286.343 153 285 154.343 285 156C285 157.657 286.343 159 288 159Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M332 159C333.657 159 335 157.657 335 156C335 154.343 333.657 153 332 153C330.343 153 329 154.343 329 156C329 157.657 330.343 159 332 159Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M24 203C25.6569 203 27 201.657 27 200C27 198.343 25.6569 197 24 197C22.3431 197 21 198.343 21 200C21 201.657 22.3431 203 24 203Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M68 203C69.6569 203 71 201.657 71 200C71 198.343 69.6569 197 68 197C66.3431 197 65 198.343 65 200C65 201.657 66.3431 203 68 203Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M112 203C113.657 203 115 201.657 115 200C115 198.343 113.657 197 112 197C110.343 197 109 198.343 109 200C109 201.657 110.343 203 112 203Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M156 203C157.657 203 159 201.657 159 200C159 198.343 157.657 197 156 197C154.343 197 153 198.343 153 200C153 201.657 154.343 203 156 203Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M200 203C201.657 203 203 201.657 203 200C203 198.343 201.657 197 200 197C198.343 197 197 198.343 197 200C197 201.657 198.343 203 200 203Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M244 203C245.657 203 247 201.657 247 200C247 198.343 245.657 197 244 197C242.343 197 241 198.343 241 200C241 201.657 242.343 203 244 203Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M288 203C289.657 203 291 201.657 291 200C291 198.343 289.657 197 288 197C286.343 197 285 198.343 285 200C285 201.657 286.343 203 288 203Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M332 203C333.657 203 335 201.657 335 200C335 198.343 333.657 197 332 197C330.343 197 329 198.343 329 200C329 201.657 330.343 203 332 203Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M24 247C25.6569 247 27 245.657 27 244C27 242.343 25.6569 241 24 241C22.3431 241 21 242.343 21 244C21 245.657 22.3431 247 24 247Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M68 247C69.6569 247 71 245.657 71 244C71 242.343 69.6569 241 68 241C66.3431 241 65 242.343 65 244C65 245.657 66.3431 247 68 247Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M112 247C113.657 247 115 245.657 115 244C115 242.343 113.657 241 112 241C110.343 241 109 242.343 109 244C109 245.657 110.343 247 112 247Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M156 247C157.657 247 159 245.657 159 244C159 242.343 157.657 241 156 241C154.343 241 153 242.343 153 244C153 245.657 154.343 247 156 247Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M200 247C201.657 247 203 245.657 203 244C203 242.343 201.657 241 200 241C198.343 241 197 242.343 197 244C197 245.657 198.343 247 200 247Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M244 247C245.657 247 247 245.657 247 244C247 242.343 245.657 241 244 241C242.343 241 241 242.343 241 244C241 245.657 242.343 247 244 247Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M288 247C289.657 247 291 245.657 291 244C291 242.343 289.657 241 288 241C286.343 241 285 242.343 285 244C285 245.657 286.343 247 288 247Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M332 247C333.657 247 335 245.657 335 244C335 242.343 333.657 241 332 241C330.343 241 329 242.343 329 244C329 245.657 330.343 247 332 247Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M24 291C25.6569 291 27 289.657 27 288C27 286.343 25.6569 285 24 285C22.3431 285 21 286.343 21 288C21 289.657 22.3431 291 24 291Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M68 291C69.6569 291 71 289.657 71 288C71 286.343 69.6569 285 68 285C66.3431 285 65 286.343 65 288C65 289.657 66.3431 291 68 291Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M112 291C113.657 291 115 289.657 115 288C115 286.343 113.657 285 112 285C110.343 285 109 286.343 109 288C109 289.657 110.343 291 112 291Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M156 291C157.657 291 159 289.657 159 288C159 286.343 157.657 285 156 285C154.343 285 153 286.343 153 288C153 289.657 154.343 291 156 291Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M200 291C201.657 291 203 289.657 203 288C203 286.343 201.657 285 200 285C198.343 285 197 286.343 197 288C197 289.657 198.343 291 200 291Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M244 291C245.657 291 247 289.657 247 288C247 286.343 245.657 285 244 285C242.343 285 241 286.343 241 288C241 289.657 242.343 291 244 291Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M288 291C289.657 291 291 289.657 291 288C291 286.343 289.657 285 288 285C286.343 285 285 286.343 285 288C285 289.657 286.343 291 288 291Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M332 291C333.657 291 335 289.657 335 288C335 286.343 333.657 285 332 285C330.343 285 329 286.343 329 288C329 289.657 330.343 291 332 291Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M24 335C25.6569 335 27 333.657 27 332C27 330.343 25.6569 329 24 329C22.3431 329 21 330.343 21 332C21 333.657 22.3431 335 24 335Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M68 335C69.6569 335 71 333.657 71 332C71 330.343 69.6569 329 68 329C66.3431 329 65 330.343 65 332C65 333.657 66.3431 335 68 335Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M112 335C113.657 335 115 333.657 115 332C115 330.343 113.657 329 112 329C110.343 329 109 330.343 109 332C109 333.657 110.343 335 112 335Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M156 335C157.657 335 159 333.657 159 332C159 330.343 157.657 329 156 329C154.343 329 153 330.343 153 332C153 333.657 154.343 335 156 335Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M200 335C201.657 335 203 333.657 203 332C203 330.343 201.657 329 200 329C198.343 329 197 330.343 197 332C197 333.657 198.343 335 200 335Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M244 335C245.657 335 247 333.657 247 332C247 330.343 245.657 329 244 329C242.343 329 241 330.343 241 332C241 333.657 242.343 335 244 335Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M288 335C289.657 335 291 333.657 291 332C291 330.343 289.657 329 288 329C286.343 329 285 330.343 285 332C285 333.657 286.343 335 288 335Z\" fill=\"#CBD0D4\"/>\r\n<path d=\"M332 335C333.657 335 335 333.657 335 332C335 330.343 333.657 329 332 329C330.343 329 329 330.343 329 332C329 333.657 330.343 335 332 335Z\" fill=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M68 68L112 112\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M112 112L156 68\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M156 68L200 112\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M200 112L244 68\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M244 68L288 112\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M68 156H112\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M112 156H156\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M156 156L200 200\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M200 200H244\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M244 200L288 156\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M112 244L156 288\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M156 288H200\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M200 288L244 244\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M244 244H288\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M288 244L332 288\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M200 112V200\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M244 68V156\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M112 156V244\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M156 68V156\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M288 112V244\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M68 244L112 288\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M156 288V332\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.45\" d=\"M200 288V332\" stroke=\"#CBD0D4\"/>\r\n<path opacity=\"0.7\" d=\"M168 112H68V212H168V112Z\" stroke=\"#F04B1F\"/>\r\n<path d=\"M112 73C114.761 73 117 70.7614 117 68C117 65.2386 114.761 63 112 63C109.239 63 107 65.2386 107 68C107 70.7614 109.239 73 112 73Z\" fill=\"#11161F\"/>\r\n<path d=\"M156 73C158.761 73 161 70.7614 161 68C161 65.2386 158.761 63 156 63C153.239 63 151 65.2386 151 68C151 70.7614 153.239 73 156 73Z\" fill=\"#11161F\"/>\r\n<path d=\"M200 117C202.761 117 205 114.761 205 112C205 109.239 202.761 107 200 107C197.239 107 195 109.239 195 112C195 114.761 197.239 117 200 117Z\" fill=\"#11161F\"/>\r\n<path d=\"M244 73C246.761 73 249 70.7614 249 68C249 65.2386 246.761 63 244 63C241.239 63 239 65.2386 239 68C239 70.7614 241.239 73 244 73Z\" fill=\"#11161F\"/>\r\n<path d=\"M288 117C290.761 117 293 114.761 293 112C293 109.239 290.761 107 288 107C285.239 107 283 109.239 283 112C283 114.761 285.239 117 288 117Z\" fill=\"#11161F\"/>\r\n<path d=\"M332 117C334.761 117 337 114.761 337 112C337 109.239 334.761 107 332 107C329.239 107 327 109.239 327 112C327 114.761 329.239 117 332 117Z\" fill=\"#11161F\"/>\r\n<path d=\"M68 161C70.7614 161 73 158.761 73 156C73 153.239 70.7614 151 68 151C65.2386 151 63 153.239 63 156C63 158.761 65.2386 161 68 161Z\" fill=\"#11161F\"/>\r\n<path d=\"M156 161C158.761 161 161 158.761 161 156C161 153.239 158.761 151 156 151C153.239 151 151 153.239 151 156C151 158.761 153.239 161 156 161Z\" fill=\"#11161F\"/>\r\n<path d=\"M200 205C202.761 205 205 202.761 205 200C205 197.239 202.761 195 200 195C197.239 195 195 197.239 195 200C195 202.761 197.239 205 200 205Z\" fill=\"#11161F\"/>\r\n<path d=\"M244 205C246.761 205 249 202.761 249 200C249 197.239 246.761 195 244 195C241.239 195 239 197.239 239 200C239 202.761 241.239 205 244 205Z\" fill=\"#11161F\"/>\r\n<path d=\"M288 161C290.761 161 293 158.761 293 156C293 153.239 290.761 151 288 151C285.239 151 283 153.239 283 156C283 158.761 285.239 161 288 161Z\" fill=\"#11161F\"/>\r\n<path d=\"M112 249C114.761 249 117 246.761 117 244C117 241.239 114.761 239 112 239C109.239 239 107 241.239 107 244C107 246.761 109.239 249 112 249Z\" fill=\"#11161F\"/>\r\n<path d=\"M156 293C158.761 293 161 290.761 161 288C161 285.239 158.761 283 156 283C153.239 283 151 285.239 151 288C151 290.761 153.239 293 156 293Z\" fill=\"#11161F\"/>\r\n<path d=\"M200 293C202.761 293 205 290.761 205 288C205 285.239 202.761 283 200 283C197.239 283 195 285.239 195 288C195 290.761 197.239 293 200 293Z\" fill=\"#11161F\"/>\r\n<path d=\"M244 249C246.761 249 249 246.761 249 244C249 241.239 246.761 239 244 239C241.239 239 239 241.239 239 244C239 246.761 241.239 249 244 249Z\" fill=\"#11161F\"/>\r\n<path d=\"M288 249C290.761 249 293 246.761 293 244C293 241.239 290.761 239 288 239C285.239 239 283 241.239 283 244C283 246.761 285.239 249 288 249Z\" fill=\"#11161F\"/>\r\n<path d=\"M244 337C246.761 337 249 334.761 249 332C249 329.239 246.761 327 244 327C241.239 327 239 329.239 239 332C239 334.761 241.239 337 244 337Z\" fill=\"#11161F\"/>\r\n<path d=\"M200 337C202.761 337 205 334.761 205 332C205 329.239 202.761 327 200 327C197.239 327 195 329.239 195 332C195 334.761 197.239 337 200 337Z\" fill=\"#11161F\"/>\r\n<path d=\"M68 118C71.3137 118 74 115.314 74 112C74 108.686 71.3137 106 68 106C64.6863 106 62 108.686 62 112C62 115.314 64.6863 118 68 118Z\" fill=\"#F04B1F\"/>\r\n<path d=\"M168 118C171.314 118 174 115.314 174 112C174 108.686 171.314 106 168 106C164.686 106 162 108.686 162 112C162 115.314 164.686 118 168 118Z\" fill=\"#F04B1F\"/>\r\n<path d=\"M68 218C71.3137 218 74 215.314 74 212C74 208.686 71.3137 206 68 206C64.6863 206 62 208.686 62 212C62 215.314 64.6863 218 68 218Z\" fill=\"#F04B1F\"/>\r\n<path d=\"M168 218C171.314 218 174 215.314 174 212C174 208.686 171.314 206 168 206C164.686 206 162 208.686 162 212C162 215.314 164.686 218 168 218Z\" fill=\"#F04B1F\"/>\r\n</svg>\r\n";
function AnimatedLatticeShowcase() {
  return <figure className="lattice-showcase">
    <img src="data:image/webp;base64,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" alt="Three layered website panels with an animated lattice in the central panel." />
    <div className="lattice-showcase-screen" aria-label="Interactive lattice forming a sequence of shapes">
      <div className="lattice-showcase-inner">
        <LatticeFormations><div role="img" aria-label="Animated interactive lattice" dangerouslySetInnerHTML={{__html:latticeSvg}} /></LatticeFormations>
      </div>
    </div>
    <style>{`
      .lattice-showcase { position:relative; width:100%; max-width:1672px; margin:0; overflow:hidden; background:#0b171c }
      .lattice-showcase > img { display:block; width:100%; height:auto }
      .lattice-showcase-screen { position:absolute; left:34.51%; top:30.5%; width:30.98%; height:32.1%; overflow:hidden; display:grid; place-items:center; background:#0d191e; border-radius:1%; color:#e9e5dd; --text-primary:#e9e5dd; --accent-foundation:#f04b1f }
      .lattice-showcase-inner { width:58%; max-width:280px; aspect-ratio:1 }
      .live-lattice { width:100%; touch-action:pan-y }
      .live-lattice svg { display:block; width:100%; height:auto; overflow:visible }
      .live-lattice svg path[fill] { cursor:grab }
      .live-lattice svg path[fill="#11161F"] { fill:var(--text-primary) }
      .live-lattice svg path[fill="#F04B1F"] { fill:var(--accent-foundation) }
      .live-lattice svg path[stroke="#F04B1F"] { stroke:var(--accent-foundation) }
      .live-lattice.lattice-grabbing, .live-lattice.lattice-grabbing svg path[fill] { cursor:grabbing }
    `}</style>
  </figure>;
}
render(<AnimatedLatticeShowcase />);
