// src/generic/GenericForm.tsx — правка и создание записи любого раздела.
import { useState } from "react";
import {
  EditBase,
  CreateBase,
  Form,
  useEditContext,
  useRecordContext,
  useSaveContext,
  useDelete,
  useRedirect,
  useResourceContext,
  useGetRecordRepresentation,
} from "ra-core";
import {
  Stack,
  PageHeader,
  Breadcrumbs,
  Card,
  Grid,
  Button,
  Confirm,
  Skeleton,
  Empty,
  Banner,
  useToast,
} from "sloyka";
import { useLabels, useResourceSchema, type ResourceMeta } from "../schema";
import { RouterLink } from "../ui/shared";
import { FieldInput } from "./fields";

const FormView = ({
  r,
  mode,
}: {
  r: ResourceMeta;
  mode: "edit" | "create";
}) => {
  const record = useRecordContext();
  const { saving } = useSaveContext();
  const [deleteOne, { isPending: deleting }] = useDelete();
  const [askDelete, setAskDelete] = useState(false);
  const redirect = useRedirect();
  const toast = useToast();
  const represent = useGetRecordRepresentation(r.name);
  const readOnly = r.readOnly;
  const { tableLabel } = useLabels();

  const section = tableLabel(r.name);
  const title =
    mode === "edit" && record ? String(represent(record)) : "Новая запись";
  // id при создании ставит бэкенд — не показываем, если его не сделали обязательным в настройках.
  const fields = r.fields.filter(
    (f) => !(mode === "create" && f.name === "id" && !f.required),
  );

  const remove = () =>
    deleteOne(
      r.name,
      { id: record!.id, previousData: record },
      {
        mutationMode: "pessimistic",
        onSuccess: () => {
          toast.ok(`«${title}» удалено`);
          redirect("list", r.name);
        },
        onError: (e) =>
          toast.crit((e as Error)?.message || "Не удалось удалить запись"),
      },
    );

  return (
    <Stack gap={4}>
      <Breadcrumbs
        linkAs={RouterLink}
        items={[{ label: section, href: `/${r.name}` }, { label: title }]}
      />
      <PageHeader title={title} />
      {readOnly && (
        <Banner
          tone="warn"
          icon="info"
          title="Режим «только чтение»: изменения выключены"
        />
      )}

      <Form>
        <Card>
          <Grid columns={2}>
            {fields.map((f) => (
              <FieldInput
                key={f.name}
                resource={r}
                field={f}
                mode={mode}
                readOnly={readOnly}
              />
            ))}
          </Grid>
          <Card.Foot>
            {!readOnly && (
              <Button
                type="submit"
                variant="primary"
                icon="check"
                busy={saving}
              >
                Сохранить
              </Button>
            )}
            <Button href={`/${r.name}`} linkAs={RouterLink}>
              {readOnly ? "К списку" : "Отмена"}
            </Button>
            {mode === "edit" && !readOnly && (
              <Button
                type="button"
                variant="danger"
                busy={deleting}
                onClick={() => setAskDelete(true)}
              >
                Удалить
              </Button>
            )}
          </Card.Foot>
        </Card>
      </Form>

      {mode === "edit" && !readOnly && (
        <Confirm
          title={`Удалить «${title}»?`}
          open={askDelete}
          onOpenChange={setAskDelete}
          confirmLabel="Удалить"
          onConfirm={remove}
        >
          Запись удалится насовсем. Отменить это нельзя.
        </Confirm>
      )}
    </Stack>
  );
};

const useResource = () => useResourceSchema(useResourceContext() ?? "");

const EditPage = ({ r }: { r: ResourceMeta }) => {
  const { isPending } = useEditContext();
  return isPending ? (
    <Skeleton variant="card" />
  ) : (
    <FormView r={r} mode="edit" />
  );
};

export const GenericEdit = () => {
  const { schema: r, isPending } = useResource();
  if (isPending) return <Skeleton variant="card" />;
  if (!r) return <Empty icon="alert" title="Раздел не найден" />;
  return (
    <EditBase mutationMode="pessimistic" redirect="list">
      <EditPage r={r} />
    </EditBase>
  );
};

export const GenericCreate = () => {
  const { schema: r, isPending } = useResource();
  if (isPending) return <Skeleton variant="card" />;
  if (!r) return <Empty icon="alert" title="Раздел не найден" />;
  return (
    <CreateBase redirect="list">
      <FormView r={r} mode="create" />
    </CreateBase>
  );
};
