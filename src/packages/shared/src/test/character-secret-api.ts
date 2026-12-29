import type { CharacterFixture, CharacterSecretFixture, FixtureApiOptions } from './api-fixtures';
import { characterSecretFixture } from './api-fixtures';

type Input = { id: string; characterId: string; title: string; text: string | null; isReleased: boolean };

// Keeps the secrets of a character as the server does for their author
export function createSecretMutations(characters: CharacterFixture[], otherwise: FixtureApiOptions['onMutation']) {
  const calls: { name: string; input: Partial<Input> }[] = [];
  const deleted = new Map<string, { characterId: string; index: number; secret: CharacterSecretFixture }>();
  const answer = (secret: CharacterSecretFixture) => ({ characterSecret: secret, errors: null });

  const setSecrets = (characterId: string, secrets: CharacterSecretFixture[]) => {
    const index = characters.findIndex(({ id }) => id === characterId);
    characters[index] = { ...characters[index]!, secrets };
  };
  const ownerOf = (secretId: string) => characters.find(({ secrets }) => secrets.some(({ id }) => id === secretId))!;
  const change = (id: string, values: Partial<CharacterSecretFixture>) => {
    const { id: characterId, secrets } = ownerOf(id);
    const secret = { ...secrets.find((candidate) => candidate.id === id)!, ...values };
    setSecrets(
      characterId,
      secrets.map((candidate) => (candidate.id === id ? secret : candidate)),
    );
    return answer(secret);
  };

  const onMutation: FixtureApiOptions['onMutation'] = async (operation, variables) => {
    const name = operation.replace(/^use|Mutation$/g, '');
    const input = variables.input as Input;

    switch (name) {
      case 'CreateCharacterSecret': {
        calls.push({ name, input });
        const { secrets } = characters.find(({ id }) => id === input.characterId)!;
        const secret = characterSecretFixture({
          id: `secret-new-${calls.length}`,
          title: input.title,
          text: input.text,
        });
        setSecrets(input.characterId, [...secrets, secret]);
        return { createCharacterSecret: answer(secret) };
      }
      case 'ChangeCharacterSecret':
        calls.push({ name, input });
        return { changeCharacterSecret: change(input.id, { title: input.title, text: input.text }) };
      case 'SetCharacterSecretRelease':
        calls.push({ name, input });
        return { setCharacterSecretRelease: change(input.id, { isReleased: input.isReleased }) };
      case 'DeleteCharacterSecret': {
        calls.push({ name, input });
        const { id: characterId, secrets } = ownerOf(input.id);
        const index = secrets.findIndex(({ id }) => id === input.id);
        deleted.set(input.id, { characterId, index, secret: secrets[index]! });
        setSecrets(characterId, secrets.toSpliced(index, 1));
        return { deleteCharacterSecret: { id: input.id, errors: null } };
      }
      case 'RestoreCharacterSecret': {
        calls.push({ name, input });
        const { characterId, index, secret } = deleted.get(input.id)!;
        const { secrets } = characters.find(({ id }) => id === characterId)!;
        setSecrets(characterId, secrets.toSpliced(index, 0, secret));
        return { restoreCharacterSecret: answer(secret) };
      }
      default: {
        const data = await otherwise?.(operation, variables);
        if (name === 'RemoveCharacterFromCampaign') {
          const { secrets } = characters.find(({ id }) => id === input.id)!;
          setSecrets(
            input.id,
            secrets.map((secret) => ({ ...secret, isReleased: false, viewerCanRelease: false })),
          );
        }
        return data;
      }
    }
  };

  const callsOf = (name: string) => calls.filter((call) => call.name === name).map(({ input }) => input);

  return { onMutation, callsOf };
}
