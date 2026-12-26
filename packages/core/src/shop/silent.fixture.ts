/** What the attack says of the shop: nobody has said what a second `folders.delete` does. The shop stays so, because the client has to be careful with it. */
export const silent =
  'folders.delete: says neither `once` nor `twice`, so the client never sends it again when an answer is lost. Give it `once`, or say `twice: "harmless"` when a second time changes nothing';
