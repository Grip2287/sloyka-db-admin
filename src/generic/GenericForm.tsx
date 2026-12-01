// src/generic/GenericForm.tsx — правка и создание записи любой таблицы.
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
import {
  getMeta,
  getResourceMeta,
  tableLabel,
  type ResourceMeta,
} from "../meta";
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
  const readOnly = Boolean(getMeta()?.readOnly);

  const section = tableLabel(r.name);
  const title =
    mode === "edit" && record ? String(represent(record)) : "Новая запись";
  const pk = r.fields.find((f) => f.name === r.primaryKey);
  // Ключ, который ставит база (автонумерация, DEFAULT), при создании не показываем.
  // Ключ без значения по умолчанию сервер помечает обязательным — его вводит человек.
  const fields = r.fields.filter(
    (f) => !(mode === "create" && f === pk && (f.readOnly || !f.required)),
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
          title="Режим «только чтение»: изменения выключены на сервере"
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
          Запись удалится из рабочей базы. Отменить это нельзя.
        </Confirm>
      )}
    </Stack>
  );
};

const useResource = () => getResourceMeta(useResourceContext() ?? "");

const EditPage = ({ r }: { r: ResourceMeta }) => {
  const { isPending } = useEditContext();
  return isPending ? (
    <Skeleton variant="card" />
  ) : (
    <FormView r={r} mode="edit" />
  );
};

export const GenericEdit = () => {
  const r = useResource();
  if (!r) return <Empty icon="alert" title="Таблица не найдена" />;
  return (
    <EditBase mutationMode="pessimistic" redirect="list">
      <EditPage r={r} />
    </EditBase>
  );
};

export const GenericCreate = () => {
  const r = useResource();
  if (!r) return <Empty icon="alert" title="Таблица не найдена" />;
  return (
    <CreateBase redirect="list">
      <FormView r={r} mode="create" />
    </CreateBase>
  );
};
