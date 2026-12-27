import { focusSpace } from "../yab";

type Input = {
  /**
   * The ID of the space to select.
   *
   * @remarks
   * Use `get-spaces` to get the ID of a space.
   */
  spaceId: string;
};

const tool = async (input: Input) => {
  await focusSpace(input.spaceId);
};

export default tool;
