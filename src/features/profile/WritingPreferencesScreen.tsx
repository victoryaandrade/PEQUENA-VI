import { useState } from 'react';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Button, Field, Header, Screen } from '@/shared/components/ui';
import { Feedback, PickerField } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { UserFacingError } from '@/core/errors';

export function WritingPreferencesScreen() {
  const { preferences, setPreferences } = useWorkspace();
  const [name, setName] = useState(preferences.name);
  const [dailyGoal, setDailyGoal] = useState(String(preferences.dailyGoal));
  const [weeklyGoal, setWeeklyGoal] = useState(String(preferences.weeklyGoal));
  const [editorFontSize, setFontSize] = useState(preferences.editorFontSize);
  const [editorLineHeight, setLineHeight] = useState(preferences.editorLineHeight);
  const action = useAction();
  return (
    <Screen topInset={false}>
      <Header
        title="Preferências de escrita"
        subtitle="Suas metas e seu ritmo, guardados neste dispositivo."
      />
      <Feedback {...action} />
      <Field label="Seu nome" value={name} maxLength={160} onChangeText={setName} />
      <Field
        label="Meta diária de palavras"
        value={dailyGoal}
        onChangeText={setDailyGoal}
        keyboardType="number-pad"
        maxLength={7}
      />
      <Field
        label="Meta semanal de palavras"
        value={weeklyGoal}
        onChangeText={setWeeklyGoal}
        keyboardType="number-pad"
        maxLength={7}
      />
      <PickerField
        label="Tamanho do texto no editor"
        value={String(editorFontSize)}
        options={[16, 18, 19, 20, 22, 24, 28].map((size) => ({
          value: String(size),
          label: `${size} px`,
        }))}
        onChange={(value) => setFontSize(Number(value))}
      />
      <PickerField
        label="Espaçamento no editor"
        value={String(editorLineHeight)}
        options={[1.3, 1.5, 1.6, 1.8, 2].map((size) => ({
          value: String(size),
          label: String(size),
        }))}
        onChange={(value) => setLineHeight(Number(value))}
      />
      <Button
        label="Salvar preferências de escrita"
        loading={action.busy}
        onPress={() => {
          void action.run(async () => {
            if (!/^\d{1,7}$/.test(dailyGoal) || !/^\d{1,7}$/.test(weeklyGoal))
              throw new UserFacingError(
                'Use números inteiros nas metas. Informe zero para desativar uma meta.',
              );
            await setPreferences({
              ...preferences,
              name: name.trim(),
              dailyGoal: Number(dailyGoal),
              weeklyGoal: Number(weeklyGoal),
              editorFontSize,
              editorLineHeight,
            });
          }, 'Preferências salvas neste dispositivo.');
        }}
      />
    </Screen>
  );
}
