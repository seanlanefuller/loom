
export class Cable {
    constructor(svgLayer, x1, y1, x2, y2) {
        this.svgLayer = svgLayer;
        this.element = document.createElementNS("http://www.w3.org/2000/svg", "path");
        this.element.setAttribute("stroke", "var(--cable-color)");
        this.element.setAttribute("stroke-width", "2");
        this.element.setAttribute("fill", "none");
        this.element.classList.add("cable");

        // Add click listener for deletion
        this.element.style.cursor = "pointer";
        this.element.style.pointerEvents = "all"; // Re-enable events
        this.element.addEventListener("click", () => {
            if (this.onRemove) this.onRemove();
        });

        this.svgLayer.appendChild(this.element);

        // Hit Area (invisible thick cable)
        this.hitElement = document.createElementNS("http://www.w3.org/2000/svg", "path");
        this.hitElement.setAttribute("stroke", "transparent");
        this.hitElement.setAttribute("stroke-width", "10"); // Easier to click
        this.hitElement.setAttribute("fill", "none");
        this.hitElement.style.cursor = "pointer";
        this.hitElement.style.pointerEvents = "all"; // Re-enable events
        this.hitElement.addEventListener("click", () => {
            if (this.onRemove) this.onRemove();
        });
        this.hitElement.addEventListener("mouseenter", () => {
            this.element.setAttribute("stroke", "var(--cable-active)"); // Highlight visible cable
        });
        this.hitElement.addEventListener("mouseleave", () => {
            this.element.setAttribute("stroke", "var(--cable-color)");
        });

        this.svgLayer.appendChild(this.hitElement);

        this.update(x1, y1, x2, y2);
    }

    update(x1, y1, x2, y2) {
        // Simple Bezier curve
        const controlOffset = Math.abs(x2 - x1) * 0.5 + 20;
        const d = `M ${x1} ${y1} C ${x1 + controlOffset} ${y1}, ${x2 - controlOffset} ${y2}, ${x2} ${y2}`;
        this.element.setAttribute("d", d);
        if (this.hitElement) this.hitElement.setAttribute("d", d);
    }

    flash() {
        this.element.setAttribute("stroke", "var(--cable-active)");
        setTimeout(() => {
            this.element.setAttribute("stroke", "var(--cable-color)");
        }, 150);
    }

    remove() {
        if (this.element.parentElement) {
            this.element.parentElement.removeChild(this.element);
        }
        if (this.hitElement && this.hitElement.parentElement) {
            this.hitElement.parentElement.removeChild(this.hitElement);
        }
    }
}
