import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useUploadImageMutation as UploadImageMutation } from './__generated__/useUploadImageMutation.graphql';

const mutation = graphql`
  mutation useUploadImageMutation($contentType: String!, $data: Base64String!) {
    uploadImage(input: { contentType: $contentType, data: $data }) {
      imageId
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const errorsOf = (response: UploadImageMutation['response']) => response.uploadImage.errors;

export function useUploadImageMutation() {
  return usePromiseMutation<UploadImageMutation>(mutation, errorsOf);
}
