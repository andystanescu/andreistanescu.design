"use client";
import { ExpandableEntry } from "../ExpandableEntry";
import type { Testimonial } from "@/lib/testimonials";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { TestimonialActions } from "@/components/admin/TestimonialActions/TestimonialActions";
import { TestimonialEditor } from "./TestimonialEditor";

export function TestimonialRow({ item, index, count }: { item: Testimonial; index: number; count: number }) {
  return <ExpandableEntry label={`testimonial from ${item.name}`} heading={item.name} excerpt={item.testimonial}
    actions={<>
        <TestimonialActions id={item.id} name={item.name} published={!!item.published} />
        <form action="/api/admin/testimonials" method="post"><input type="hidden" name="id" value={item.id} /><button name="action" value="up" disabled={index === 0} aria-label={`Move ${item.name} up`}><AdminIcon name="direction-arrow-up" /></button><button name="action" value="down" disabled={index === count - 1} aria-label={`Move ${item.name} down`}><AdminIcon name="direction-arrow-down" /></button></form>
    </>}>
    {close => <TestimonialEditor item={item} onCancel={close} />}
  </ExpandableEntry>;
}
