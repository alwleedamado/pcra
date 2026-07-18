/**
 * @pcra/engine — IR Generation
 * The JSON-serializable Intermediate Representation handed to Generators.
 * Shape matches the PCRA Agent Handoff spec, Section 6.
 */

export interface IROrderedModule {
  id: string;
  importPath: string;
  injectedDependencies: Record<string, string>;
}

export interface IRViewBinding {
  importPath: string;
  moduleId: string;
  order: number;
}

export interface IRApiRoute {
  method: string;
  path: string;
  handlerModule: string;
  handlerMethod: string;
}

export interface IntermediateRepresentation {
  target: string;
  orderedModules: IROrderedModule[];
  viewBindings: Record<string, IRViewBinding>;
  apiRoutes: IRApiRoute[];
}
