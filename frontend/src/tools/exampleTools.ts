const exampleTools = {
  echo: {
    fn: async (text = ''): Promise<string> => `Echo: ${text}`,
    description: 'Returns the input back'
  }
};

export default exampleTools;
