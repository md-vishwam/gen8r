"use client";

import { useState } from "react";
import { paths } from "@/client/paths";
import { Button, Choices, Field, Notice, PieceCard, PieceImage, Screen, Stack, Surface, Swatches, Text, TextInput, Tick } from "@/ui";

const ROLES = ["display", "title", "heading", "body", "label", "caption", "eyebrow"] as const;

// Every part a screen may use, in one place. A new screen is assembled from
// these; a new part is added here first.
export function GalleryScreen() {
  const [choice, setChoice] = useState<string | null>("b");
  const [color, setColor] = useState("#7304CD");
  return (
    <Screen title="Components" lead="The closed set of parts every screen is built from." back={{ href: paths.start(), label: "Start" }} next="This line always says what happens next." action={<Button size="touch">Main action</Button>}>
      <Stack gap="xl">
        <Stack gap="sm">
          <Text role="eyebrow" tone="signal">Type roles</Text>
          {ROLES.map((role) => (
            <Text key={role} role={role}>{`${role}: A week of posts`}</Text>
          ))}
        </Stack>
        <Stack gap="sm">
          <Text role="eyebrow" tone="signal">Buttons</Text>
          <Button size="touch">Primary</Button>
          <Button size="touch" variant="outline">Secondary</Button>
          <Button size="touch" variant="ghost">Quiet</Button>
          <div className="flex gap-2">
            <Button size="touch-inline">Inline</Button>
            <Button size="touch-inline" variant="outline">Inline</Button>
          </div>
        </Stack>
        <Stack gap="sm">
          <Text role="eyebrow" tone="signal">Field, choices, swatches</Text>
          <Field label="Label" example="For example: every field shows one" htmlFor="gallery-field">
            <TextInput id="gallery-field" defaultValue="Typed text" />
          </Field>
          <Choices label="Choices" options={[{ value: "a", label: "One tap" }, { value: "b", label: "Picked" }, { value: "c", label: "Another" }]} value={choice} onChange={setChoice} />
          <Swatches label="Colours" colors={["#7304CD", "#C99A2E", "#2A2420"]} value={color} onChange={setColor} />
        </Stack>
        <Stack gap="sm">
          <Text role="eyebrow" tone="signal">Notices and ticks</Text>
          <Notice>Information the customer needs now.</Notice>
          <Notice tone="positive">Something worked.</Notice>
          <Notice tone="caution">Something needs a look.</Notice>
          <Notice tone="danger">Something failed, and what to do.</Notice>
          <Surface>
            <ul className="flex flex-col gap-2">
              <Tick done>Finished line</Tick>
              <Tick done={false}>Waiting line</Tick>
            </ul>
          </Surface>
        </Stack>
        <Stack gap="sm">
          <Text role="eyebrow" tone="signal">Piece card</Text>
          <PieceCard kind="Photo post" status="Ready" statusTone="positive" media={<PieceImage src="/samples/floral-arch.jpg" alt="Sample" pendingLabel="Designing" />} caption="The caption sits under the piece, three lines at most." />
          <PieceCard kind="Reel" status="Designing" statusTone="signal" media={<PieceImage src={null} alt="Pending" pendingLabel="Designing" />} />
        </Stack>
        <Stack gap="sm">
          <Text role="eyebrow" tone="signal">Carried renderer</Text>
          <PieceCard kind="Old platform overlay" status="Drawn by the current platform's renderer, copied unchanged" media={<PieceImage src="/api/v1/dev/carried" alt="Carried render" pendingLabel="Rendering" />} />
        </Stack>
      </Stack>
    </Screen>
  );
}
