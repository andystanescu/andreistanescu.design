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
    <img src="/assets/conscept-lattice-showcase.png" alt="Three layered website panels with an animated lattice in the central panel." />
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
