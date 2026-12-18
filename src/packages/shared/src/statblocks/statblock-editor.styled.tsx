import { styled } from 'next-yak';

export const EditorForm = styled.form`
  container-type: inline-size;
  min-width: 0;
`;

export const EditorLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-6);

  @container (max-width: 860px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const EditorGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const FieldGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 4)), 1fr));
  align-items: start;
  gap: var(--space-4);
`;

export const EditorPreview = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const EditorActions = styled.div`
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) 0;
  background: var(--bg);
`;
