import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Button, Dialog, Input, Select, Textarea } from "@sohizi/ui-v2"
import {
  FIELD_PATTERNS,
  REFERENCE_ASSET_TYPE,
  REFERENCE_FIELDS,
  REFERENCE_TYPE_OPTIONS,
  buildReferenceAttributes,
  getReferenceAssets,
} from "../model/reference-form"
import { ReferenceAssetPicker } from "./reference-asset-picker"
import type {
  ReferenceField,
  ReferenceFieldValues,
} from "../model/reference-form"
import type { HfAsset, HfReferenceType } from "@/shared/api"
import { createProjectReferenceMutationOptions } from "@/shared/api"

type CreateReferenceProps = {
  projectId: string
  assets: ReadonlyArray<HfAsset>
  onClose: () => void
  onAddAsset: (kind: "image" | "audio" | "font") => void
}

function AttributeInput({
  field,
  value,
  onChange,
}: {
  field: ReferenceField
  value: string
  onChange: (value: string) => void
}) {
  if (field.input === "select") {
    return (
      <Select
        className="w-full [&>button]:w-full"
        label={field.label}
        options={field.options}
        value={value}
        onValueChange={onChange}
      />
    )
  }
  return (
    <Input
      label={field.optional ? `${field.label} (optional)` : field.label}
      name={field.key}
      type={field.input === "number" ? "number" : "text"}
      required={!field.optional}
      min={field.min}
      max={field.max}
      maxLength={200}
      pattern={FIELD_PATTERNS[field.input]}
      title={field.helper}
      placeholder={field.placeholder}
      helperText={field.helper}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

function CreateReferenceForm({
  projectId,
  assets,
  onClose,
  onAddAsset,
}: CreateReferenceProps) {
  const [type, setType] = useState<HfReferenceType>("character")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [assetId, setAssetId] = useState<string | null>(null)
  const [values, setValues] = useState<ReferenceFieldValues>({})
  const createReference = useMutation(
    createProjectReferenceMutationOptions(projectId),
  )
  const hasAssets = getReferenceAssets(type, assets).length > 0

  const changeType = (value: string) => {
    const next = REFERENCE_TYPE_OPTIONS.find(
      (option) => option.value === value,
    )?.value
    if (!next || next === type) return
    // The same key can mean something else on another type, such as "age".
    setValues({})
    if (REFERENCE_ASSET_TYPE[next] !== REFERENCE_ASSET_TYPE[type]) {
      setAssetId(null)
    }
    setType(next)
  }

  const submit = () => {
    if (!assetId || createReference.isPending) return
    createReference.mutate(
      {
        type,
        name: name.trim(),
        description: description.trim() || undefined,
        assetId,
        attributes: buildReferenceAttributes(type, values),
      },
      { onSuccess: onClose },
    )
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <Select
        className="w-full [&>button]:w-full"
        label="Type"
        options={REFERENCE_TYPE_OPTIONS}
        value={type}
        onValueChange={changeType}
      />
      <ReferenceAssetPicker
        type={type}
        assets={assets}
        value={assetId}
        onChange={setAssetId}
        onAddAsset={onAddAsset}
      />
      <Input
        label="Name"
        name="name"
        required
        pattern={FIELD_PATTERNS.text}
        maxLength={150}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Textarea
        label="Description (optional)"
        name="description"
        rows={3}
        maxLength={2000}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      {REFERENCE_FIELDS[type].map((field) => (
        <AttributeInput
          key={`${type}-${field.key}`}
          field={field}
          value={values[field.key] ?? field.defaultValue ?? ""}
          onChange={(value) =>
            setValues((prev) => ({ ...prev, [field.key]: value }))
          }
        />
      ))}
      {createReference.error ? (
        <p role="alert" className="text-[0.8125rem] text-status-danger">
          {createReference.error.message}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="Ghost" label="Cancel" onClick={onClose} />
        <Button
          type="submit"
          variant="Fire"
          label={createReference.isPending ? "Creating" : "Create reference"}
          disabled={createReference.isPending || !hasAssets}
        />
      </div>
    </form>
  )
}

export function CreateReferenceDialog({
  open,
  ...props
}: CreateReferenceProps & { open: boolean }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) props.onClose()
      }}
      closedby="closerequest"
      title="Create a reference"
      description="Something Koli should keep the same every time it appears."
      className="max-w-140"
    >
      {open ? <CreateReferenceForm {...props} /> : null}
    </Dialog>
  )
}
