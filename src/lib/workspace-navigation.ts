export const workspaceViews=['overview','Tasks','Projects','Areas','calendar','documents','Notes','DailyLogs','QuickLinks','Review','settings','account','trash'] as const;
export type WorkspaceView=typeof workspaceViews[number];
export function workspaceView(value:unknown):WorkspaceView{return typeof value==='string'&&workspaceViews.includes(value as WorkspaceView)?value as WorkspaceView:'overview';}
