import { Buffer } from 'node:buffer';
import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

type ScanReport = {
  configuration: string;
  forbidden: string[];
  noted: string[];
  dexForbidden: string[];
  dexNoted: string[];
  manifestForbidden: string[];
  prebuiltExpoMavenRepos: number;
};

// createRequire returns an untyped module. The assertion matches module.exports.
const {
  parseGradleDependencyText,
  classifyMavenCoordinate,
  scanDexBuffers,
  scanManifestXml,
  buildScanReport,
} = require('./scanDependencies') as {
  parseGradleDependencyText: (text: string) => {
    graphHeaderFound: boolean;
    coordinates: string[];
  };
  classifyMavenCoordinate: (coordinate: string) => 'forbidden' | 'noted' | 'ok';
  scanDexBuffers: (buffers: Buffer[]) => { forbidden: string[]; noted: string[] };
  scanManifestXml: (text: string) => { forbidden: string[] };
  buildScanReport: (input: {
    coordinates: string[];
    dexBuffers: Buffer[];
    manifestXml: string;
    prebuiltCount: number;
  }) => ScanReport;
};

const materialCoordinate = 'com.google.android.material:material:1.13.0';
const installReferrerCoordinate = 'com.android.installreferrer:installreferrer:2.2';

const releaseGraph = [
  'releaseRuntimeClasspath - Runtime classpath of compilation release.',
  `+--- ${materialCoordinate}`,
  `+--- ${installReferrerCoordinate}`,
  '+--- project :expo-modules-core',
].join('\n');

const reportKeys = [
  'configuration',
  'forbidden',
  'noted',
  'dexForbidden',
  'dexNoted',
  'manifestForbidden',
  'prebuiltExpoMavenRepos',
];

describe('free-software dependency scan', () => {
  it('keeps material, notes install referrer, and drops a project line', () => {
    const parsed = parseGradleDependencyText(releaseGraph);

    expect(parsed.graphHeaderFound).toBe(true);
    expect(parsed.coordinates).toEqual([installReferrerCoordinate, materialCoordinate]);
    expect(classifyMavenCoordinate(materialCoordinate)).toBe('ok');
    expect(classifyMavenCoordinate(installReferrerCoordinate)).toBe('noted');

    const report = buildScanReport({
      coordinates: parsed.coordinates,
      dexBuffers: [],
      manifestXml: '',
      prebuiltCount: 0,
    });
    expect(Object.keys(report)).toEqual(reportKeys);
    expect(report.configuration).toBe('releaseRuntimeClasspath');
    expect(report.forbidden).toEqual([]);
    expect(report.noted).toEqual([installReferrerCoordinate]);
    expect(report.dexForbidden).toEqual([]);
    expect(report.manifestForbidden).toEqual([]);
  });

  it('forbids firebase-messaging on that same graph', () => {
    const firebaseCoordinate = 'com.google.firebase:firebase-messaging:25.0.1';
    const parsed = parseGradleDependencyText(`${releaseGraph}\n+--- ${firebaseCoordinate} (*)\n`);

    const report = buildScanReport({
      coordinates: parsed.coordinates,
      dexBuffers: [],
      manifestXml: '',
      prebuiltCount: 0,
    });
    expect(report.forbidden).toEqual([firebaseCoordinate]);
  });

  it('reports the resolved version after an arrow', () => {
    const parsed = parseGradleDependencyText(
      [
        'releaseRuntimeClasspath',
        '+--- com.android.installreferrer:installreferrer:2.1 -> 2.2',
      ].join('\n')
    );
    expect(parsed.coordinates).toEqual([installReferrerCoordinate]);
  });

  it('reports a missing releaseRuntimeClasspath header', () => {
    expect(parseGradleDependencyText(`+--- ${materialCoordinate}`).graphHeaderFound).toBe(false);
  });

  it('forbids ML Kit', () => {
    expect(classifyMavenCoordinate('com.google.mlkit:barcode-scanning:17.3.0')).toBe('forbidden');
  });

  it('forbids OpenIAP', () => {
    expect(classifyMavenCoordinate('io.github.hyochan.openiap:openiap-google:1.0.0')).toBe(
      'forbidden'
    );
  });

  it('allows Truth', () => {
    expect(classifyMavenCoordinate('com.google.truth:truth:1.4.5')).toBe('ok');
  });

  it('does not treat the Android Auto manifest name as a dex descriptor', () => {
    expect(scanDexBuffers([Buffer.from('com.google.android.gms.car.application')])).toEqual({
      forbidden: [],
      noted: [],
    });
  });

  it('forbids a Play Services type descriptor in dex', () => {
    expect(scanDexBuffers([Buffer.from('Lcom/google/android/gms/common/api/GoogleApi;')])).toEqual({
      forbidden: ['Lcom/google/android/gms/'],
      noted: [],
    });
  });

  it('notes an install referrer type descriptor in dex', () => {
    expect(
      scanDexBuffers([Buffer.from('Lcom/android/installreferrer/api/InstallReferrerClient;')])
    ).toEqual({
      forbidden: [],
      noted: ['Lcom/android/installreferrer/'],
    });
  });

  it('allows only the Android Auto descriptor in the release manifest', () => {
    const autoOnly = 'android:name="com.google.android.gms.car.application"';
    expect(scanManifestXml(autoOnly)).toEqual({ forbidden: [] });
    expect(scanManifestXml(`${autoOnly} com.google.android.gms.ads`)).toEqual({
      forbidden: ['com.google.android.gms'],
    });
  });

  it('records a prebuilt-repo count of 20 on a clean report', () => {
    const report = buildScanReport({
      coordinates: [],
      dexBuffers: [],
      manifestXml: '',
      prebuiltCount: 20,
    });
    expect(report.prebuiltExpoMavenRepos).toBe(20);
    expect(report.forbidden).toEqual([]);
    expect(report.dexForbidden).toEqual([]);
    expect(report.manifestForbidden).toEqual([]);
  });
});
