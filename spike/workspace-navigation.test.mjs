import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceView,workspaceViews} from '../src/lib/workspace-navigation.ts';
test('refresh view accepts only known module identifiers, never arrays or arbitrary query input',()=>{for(const view of workspaceViews)assert.equal(workspaceView(view),view);for(const value of [undefined,null,['Notes'],'__proto__','https://example.com','<script>',''])assert.equal(workspaceView(value),'overview');});
