# Third-party notices and source availability

This notice accompanies **Sweet Times Forest Film**, including its browser bundle and the editable project sources. It records the versions installed for this distribution. `package.json` and `package-lock.json` are the dependency manifests; the lockfile records exact release URLs and integrity hashes.

The application as a combined work is distributed under **GNU GPL version 3**. The full GPL text is in `LICENSE`. Original component notices and grants remain in force as described below. Keep this notice, `LICENSE`, and any `assets/app.js.LEGAL.txt` file with redistributed builds.

## Components

| Component | Version in this project | Function | License |
| --- | --- | --- | --- |
| Three.js (`three`) | 0.187.0 | Scene graph, materials, animation and WebGL rendering | MIT |
| meSpeak (`mespeak`) | npm package 2.0.2; included wrapper identifies its library as meSpeak 1.9.6 | Offline text-to-speech engine and English pronunciation data | GNU GPL v3 |
| eSpeak through speak.js/meSpeak | Embedded engine version `1.45.04 25.Apr.11` | Formant speech synthesis | GNU GPL v3; retain the original source notices, including any later-version permissions |
| Mediabunny (`mediabunny`) | 1.66.5 | Browser media encoding/muxing | MPL 2.0; additionally available under GPL v3 in this combined work as explained below |
| esbuild (`esbuild`) | 0.28.2 | Development/build tool; not a browser runtime dependency | MIT |

No upstream dependency source files were edited for this application. The project adds its own integration, deterministic soundtrack and speech processing in `src/`. Bundling and minification do not remove the source-license notices retained here.

## Source availability and rebuilding

The editable application source is the accompanying `src/` directory, `scripts/` build and development scripts, HTML/CSS files, package manifests, and lockfile. To build the application from that source using a compatible Node.js/npm installation:

```sh
npm ci
npm run build
```

The following source archives are included beside this application and are available without charge from the same repository/site:

| Local source download | Exact bytes | SHA-256 |
| --- | ---: | --- |
| [speak.js / eSpeak source](third_party/speak.js-source.tar.gz) | 2,324,352 | `af30b74e164bdcaef792185ae1bfbe533c9c7a5226643cda5ed37cee7bd0eed5` |
| [meSpeak 2.0.2 package source and data](third_party/mespeak-2.0.2.tgz) | 1,659,986 | `e7bf9285dd555ba921e975e944f451a0c2cde82f6f8b6072d5a162b0daa93a53` |
| [Mediabunny 1.66.5 package and TypeScript source](third_party/mediabunny-1.66.5.tgz) | 2,431,599 | `5ff58a9c422550422e75def409bf69e6f722eb49b4135b3d8a352d073547c198` |
| [Three.js 0.187.0 package source](third_party/three-0.187.0.tgz) | 4,795,351 | `ff540832ded0cfe919764d24a3d88f3e2a05f23303f876423e4f893841e90728` |

The three npm archives are unchanged release tarballs and were checked against their published SHA-512 integrity values. The speech-engine archive is the pinned upstream GitHub codeload archive, preserved byte-for-byte and verified by SHA-256. It contains the tracked source tree and original notices without Git metadata. Source files inside these archives retain their original license and copyright headers.

The exact dependency releases are also available from these pinned upstream release archives:

- [Three.js 0.187.0 package](https://registry.npmjs.org/three/-/three-0.187.0.tgz)
- [meSpeak 2.0.2 package](https://registry.npmjs.org/mespeak/-/mespeak-2.0.2.tgz)
- [Mediabunny 1.66.5 package](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.5.tgz) — includes the preferred TypeScript source in `src/`.
- [esbuild 0.28.2 package](https://registry.npmjs.org/esbuild/-/esbuild-0.28.2.tgz)

The meSpeak package contains its JavaScript wrapper, the generated `src/ESpeak.js` engine, `src/mespeak_config.json`, and voice/pronunciation data. Its published package records source revision [`5edce8f28455a74af54273fe60358c5098ed8f89`](https://github.com/mikolalysenko/mespeak/tree/5edce8f28455a74af54273fe60358c5098ed8f89).

The Mediabunny package records source revision [`52ca0157194bad6ae3f2a4238cf7cffaa7b8449a`](https://github.com/Vanilagy/mediabunny/tree/52ca0157194bad6ae3f2a4238cf7cffaa7b8449a). Its local archive includes the source, license, and release files as published, without modification.

The Three.js package records source revision [`7e89746a687bb88271253698fa108b1dd59825d0`](https://github.com/mrdoob/three.js/tree/7e89746a687bb88271253698fa108b1dd59825d0). Its local archive likewise retains the published source and notices.

The preferred C++ source for the embedded eSpeak 1.45.04 engine, the speak.js JavaScript port, pronunciation data, and the port's build scripts are available in the following pinned upstream tree:

- [speak.js source at `9c6f642f7d78bab51d16b2e8b79cdf205643ec35`](https://github.com/kripken/speak.js/tree/9c6f642f7d78bab51d16b2e8b79cdf205643ec35)
- [Exact upstream archive used by this distribution](https://codeload.github.com/kripken/speak.js/tar.gz/9c6f642f7d78bab51d16b2e8b79cdf205643ec35)

The source tree contains `src/`, `dictsource/`, `espeak-data/`, its GNU GPL text, and `src/emscripten.sh` plus related build files. `src/synthdata.cpp` identifies the same `1.45.04 25.Apr.11` engine version embedded in the installed npm package. The upstream port uses its historical Emscripten build environment; the normal application build consumes the supplied generated engine JavaScript. Rebuilding the historical C++ port is separate from rebuilding this application's browser bundle.

For further redistribution, retain the application sources and these source archives together with the browser build, or provide equivalent, clearly identified access beside the build download as required by GPL section 6. A source map is useful supplementary material and does not replace preferred source forms. The local speech-engine archive expands into `speak.js-9c6f642f7d78bab51d16b2e8b79cdf205643ec35/` and includes the corresponding C++/port/build sources described above.

### Reproducing the source archives

Run the included script using Node.js 20 or later:

```sh
node scripts/vendor-sources.mjs
```

The script downloads each missing archive from the exact URLs above, verifies its byte count and SHA-256 before writing it, and verifies every archive already present. For npm tarballs it also verifies the published SHA-512 integrity value. A mismatch is an error; the script does not silently replace an existing mismatched file. It needs only Node.js built-ins, so it can run before `npm ci`. For a separate staging directory, use `node scripts/vendor-sources.mjs --output-dir /path/to/staging`.

Published npm integrity values used for verification:

```text
mespeak@2.0.2
sha512-vrSqilK/IXXpgPqyFQjuJLqwO6TYgVXd84hGj76F1jQ/DEBna4wjSntyTz/zlaH/6oJm8cRj50AkpKcLzQiuxQ==

mediabunny@1.66.5
sha512-g2H+TdA0cKszM4ZKae9JszxWKLUpmte1Je/F9TY5Et0uO9a6k82V7HGrI3X9RT6ILFOK3Vi2nB9SjifWn5yyPw==

three@0.187.0
sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==
```

## Three.js 0.187.0 — MIT

Upstream: <https://github.com/mrdoob/three.js>

The following text is reproduced from the installed release's `LICENSE`:

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## meSpeak 2.0.2 package and eSpeak/speak.js — GNU GPL v3

- meSpeak project and license statement: <https://www.masswerk.at/mespeak/>
- npm wrapper source: <https://github.com/mikolalysenko/mespeak>
- speak.js source: <https://github.com/kripken/speak.js>
- Original eSpeak project: <https://espeak.sourceforge.net/>

The meSpeak project explicitly states that eSpeak is licensed under GNU GPL version 3 and that the same GPL v3 applies to meSpeak because it incorporates eSpeak. The npm package uses the general metadata label `GPL`; this notice specifies v3 from that upstream statement and the incorporated engine license.

Preserved attribution from the installed npm package:

```text
meSpeak v.1.9.6
based on speak.js, https://github.com/kripken/speak.js

eSpeak and other code here are under the GNU GPL.
meSpeak (Modular eSpeak) is a mod of 'speak.js' by N. Landsteiner
(2011-2014), www.masswerk.at.

Package README credit:
(c) 2011-2013 Norbert Landsteiner. GPL License
NPM entry maintained by Mikola Lysenko.
```

The eSpeak engine is by Jonathan Duddington and contributors; retain the copyright and license headers in its source files. The upstream speak.js `AUTHORS` file credits Alon Zakai, with copyright owned by the Mozilla Foundation, for the additional speak.js port work. Its original `License.txt` contains GNU GPL v3. The full GPL v3 text is reproduced in this application's `LICENSE`; this notice does not withdraw any additional permissions offered by individual upstream source files.

The project uses the bundled formant engine and `en/en-us` pronunciation data for the greeting. It does not use an externally hosted speech service. No test of voice naturalness or perceived intelligibility is implied by this licensing notice.

## Mediabunny 1.66.5 — Mozilla Public License 2.0

Upstream: <https://github.com/Vanilagy/mediabunny>

Preserved source notice:

```text
Copyright (c) 2026-present, Vanilagy and contributors

This Source Code Form is subject to the terms of the Mozilla Public
License, v. 2.0. If a copy of the MPL was not distributed with this
file, You can obtain one at https://mozilla.org/MPL/2.0/.
```

Mediabunny's covered source files remain available under MPL 2.0. The distributed release includes the preferred TypeScript source in its `src/` directory; the exact source package is linked above. No project-specific modifications to those files were made.

Because this application combines that code with the existing GPL-v3-governed meSpeak/eSpeak work, the Mediabunny covered code in this Larger Work is **additionally distributed under GNU GPL version 3 pursuant to MPL 2.0 section 3.3**. Recipients retain their MPL rights. No “Incompatible With Secondary Licenses” notice was attached to the inspected Mediabunny source files. The appearance of Exhibit B within the complete MPL license below is part of the standard license text, not an application of that notice to these files.

Mozilla's guidance on this combined distribution is available at <https://www.mozilla.org/en-US/MPL/2.0/FAQ/#using-and-distributing-software-under-the-license>, particularly FAQ 14 and 25.

Full MPL 2.0 text, reproduced from the installed release's `LICENSE`:

```text
Mozilla Public License Version 2.0
==================================

1. Definitions
--------------

1.1. "Contributor"
    means each individual or legal entity that creates, contributes to
    the creation of, or owns Covered Software.

1.2. "Contributor Version"
    means the combination of the Contributions of others (if any) used
    by a Contributor and that particular Contributor's Contribution.

1.3. "Contribution"
    means Covered Software of a particular Contributor.

1.4. "Covered Software"
    means Source Code Form to which the initial Contributor has attached
    the notice in Exhibit A, the Executable Form of such Source Code
    Form, and Modifications of such Source Code Form, in each case
    including portions thereof.

1.5. "Incompatible With Secondary Licenses"
    means

    (a) that the initial Contributor has attached the notice described
        in Exhibit B to the Covered Software; or

    (b) that the Covered Software was made available under the terms of
        version 1.1 or earlier of the License, but not also under the
        terms of a Secondary License.

1.6. "Executable Form"
    means any form of the work other than Source Code Form.

1.7. "Larger Work"
    means a work that combines Covered Software with other material, in
    a separate file or files, that is not Covered Software.

1.8. "License"
    means this document.

1.9. "Licensable"
    means having the right to grant, to the maximum extent possible,
    whether at the time of the initial grant or subsequently, any and
    all of the rights conveyed by this License.

1.10. "Modifications"
    means any of the following:

    (a) any file in Source Code Form that results from an addition to,
        deletion from, or modification of the contents of Covered
        Software; or

    (b) any new file in Source Code Form that contains any Covered
        Software.

1.11. "Patent Claims" of a Contributor
    means any patent claim(s), including without limitation, method,
    process, and apparatus claims, in any patent Licensable by such
    Contributor that would be infringed, but for the grant of the
    License, by the making, using, selling, offering for sale, having
    made, import, or transfer of either its Contributions or its
    Contributor Version.

1.12. "Secondary License"
    means either the GNU General Public License, Version 2.0, the GNU
    Lesser General Public License, Version 2.1, the GNU Affero General
    Public License, Version 3.0, or any later versions of those
    licenses.

1.13. "Source Code Form"
    means the form of the work preferred for making modifications.

1.14. "You" (or "Your")
    means an individual or a legal entity exercising rights under this
    License. For legal entities, "You" includes any entity that
    controls, is controlled by, or is under common control with You. For
    purposes of this definition, "control" means (a) the power, direct
    or indirect, to cause the direction or management of such entity,
    whether by contract or otherwise, or (b) ownership of more than
    fifty percent (50%) of the outstanding shares or beneficial
    ownership of such entity.

2. License Grants and Conditions
--------------------------------

2.1. Grants

Each Contributor hereby grants You a world-wide, royalty-free,
non-exclusive license:

(a) under intellectual property rights (other than patent or trademark)
    Licensable by such Contributor to use, reproduce, make available,
    modify, display, perform, distribute, and otherwise exploit its
    Contributions, either on an unmodified basis, with Modifications, or
    as part of a Larger Work; and

(b) under Patent Claims of such Contributor to make, use, sell, offer
    for sale, have made, import, and otherwise transfer either its
    Contributions or its Contributor Version.

2.2. Effective Date

The licenses granted in Section 2.1 with respect to any Contribution
become effective for each Contribution on the date the Contributor first
distributes such Contribution.

2.3. Limitations on Grant Scope

The licenses granted in this Section 2 are the only rights granted under
this License. No additional rights or licenses will be implied from the
distribution or licensing of Covered Software under this License.
Notwithstanding Section 2.1(b) above, no patent license is granted by a
Contributor:

(a) for any code that a Contributor has removed from Covered Software;
    or

(b) for infringements caused by: (i) Your and any other third party's
    modifications of Covered Software, or (ii) the combination of its
    Contributions with other software (except as part of its Contributor
    Version); or

(c) under Patent Claims infringed by Covered Software in the absence of
    its Contributions.

This License does not grant any rights in the trademarks, service marks,
or logos of any Contributor (except as may be necessary to comply with
the notice requirements in Section 3.4).

2.4. Subsequent Licenses

No Contributor makes additional grants as a result of Your choice to
distribute the Covered Software under a subsequent version of this
License (see Section 10.2) or under the terms of a Secondary License (if
permitted under the terms of Section 3.3).

2.5. Representation

Each Contributor represents that the Contributor believes its
Contributions are its original creation(s) or it has sufficient rights
to grant the rights to its Contributions conveyed by this License.

2.6. Fair Use

This License is not intended to limit any rights You have under
applicable copyright doctrines of fair use, fair dealing, or other
equivalents.

2.7. Conditions

Sections 3.1, 3.2, 3.3, and 3.4 are conditions of the licenses granted
in Section 2.1.

3. Responsibilities
-------------------

3.1. Distribution of Source Form

All distribution of Covered Software in Source Code Form, including any
Modifications that You create or to which You contribute, must be under
the terms of this License. You must inform recipients that the Source
Code Form of the Covered Software is governed by the terms of this
License, and how they can obtain a copy of this License. You may not
attempt to alter or restrict the recipients' rights in the Source Code
Form.

3.2. Distribution of Executable Form

If You distribute Covered Software in Executable Form then:

(a) such Covered Software must also be made available in Source Code
    Form, as described in Section 3.1, and You must inform recipients of
    the Executable Form how they can obtain a copy of such Source Code
    Form by reasonable means in a timely manner, at a charge no more
    than the cost of distribution to the recipient; and

(b) You may distribute such Executable Form under the terms of this
    License, or sublicense it under different terms, provided that the
    license for the Executable Form does not attempt to limit or alter
    the recipients' rights in the Source Code Form under this License.

3.3. Distribution of a Larger Work

You may create and distribute a Larger Work under terms of Your choice,
provided that You also comply with the requirements of this License for
the Covered Software. If the Larger Work is a combination of Covered
Software with a work governed by one or more Secondary Licenses, and the
Covered Software is not Incompatible With Secondary Licenses, this
License permits You to additionally distribute such Covered Software
under the terms of such Secondary License(s), so that the recipient of
the Larger Work may, at their option, further distribute the Covered
Software under the terms of either this License or such Secondary
License(s).

3.4. Notices

You may not remove or alter the substance of any license notices
(including copyright notices, patent notices, disclaimers of warranty,
or limitations of liability) contained within the Source Code Form of
the Covered Software, except that You may alter any license notices to
the extent required to remedy known factual inaccuracies.

3.5. Application of Additional Terms

You may choose to offer, and to charge a fee for, warranty, support,
indemnity or liability obligations to one or more recipients of Covered
Software. However, You may do so only on Your own behalf, and not on
behalf of any Contributor. You must make it absolutely clear that any
such warranty, support, indemnity, or liability obligation is offered by
You alone, and You hereby agree to indemnify every Contributor for any
liability incurred by such Contributor as a result of warranty, support,
indemnity or liability terms You offer. You may include additional
disclaimers of warranty and limitations of liability specific to any
jurisdiction.

4. Inability to Comply Due to Statute or Regulation
---------------------------------------------------

If it is impossible for You to comply with any of the terms of this
License with respect to some or all of the Covered Software due to
statute, judicial order, or regulation then You must: (a) comply with
the terms of this License to the maximum extent possible; and (b)
describe the limitations and the code they affect. Such description must
be placed in a text file included with all distributions of the Covered
Software under this License. Except to the extent prohibited by statute
or regulation, such description must be sufficiently detailed for a
recipient of ordinary skill to be able to understand it.

5. Termination
--------------

5.1. The rights granted under this License will terminate automatically
if You fail to comply with any of its terms. However, if You become
compliant, then the rights granted under this License from a particular
Contributor are reinstated (a) provisionally, unless and until such
Contributor explicitly and finally terminates Your grants, and (b) on an
ongoing basis, if such Contributor fails to notify You of the
non-compliance by some reasonable means prior to 60 days after You have
come back into compliance. Moreover, Your grants from a particular
Contributor are reinstated on an ongoing basis if such Contributor
notifies You of the non-compliance by some reasonable means, this is the
first time You have received notice of non-compliance with this License
from such Contributor, and You become compliant prior to 30 days after
Your receipt of the notice.

5.2. If You initiate litigation against any entity by asserting a patent
infringement claim (excluding declaratory judgment actions,
counter-claims, and cross-claims) alleging that a Contributor Version
directly or indirectly infringes any patent, then the rights granted to
You by any and all Contributors for the Covered Software under Section
2.1 of this License shall terminate.

5.3. In the event of termination under Sections 5.1 or 5.2 above, all
end user license agreements (excluding distributors and resellers) which
have been validly granted by You or Your distributors under this License
prior to termination shall survive termination.

************************************************************************
*                                                                      *
*  6. Disclaimer of Warranty                                           *
*  -------------------------                                           *
*                                                                      *
*  Covered Software is provided under this License on an "as is"       *
*  basis, without warranty of any kind, either expressed, implied, or  *
*  statutory, including, without limitation, warranties that the       *
*  Covered Software is free of defects, merchantable, fit for a        *
*  particular purpose or non-infringing. The entire risk as to the     *
*  quality and performance of the Covered Software is with You.        *
*  Should any Covered Software prove defective in any respect, You     *
*  (not any Contributor) assume the cost of any necessary servicing,   *
*  repair, or correction. This disclaimer of warranty constitutes an   *
*  essential part of this License. No use of any Covered Software is   *
*  authorized under this License except under this disclaimer.         *
*                                                                      *
************************************************************************

************************************************************************
*                                                                      *
*  7. Limitation of Liability                                          *
*  --------------------------                                          *
*                                                                      *
*  Under no circumstances and under no legal theory, whether tort      *
*  (including negligence), contract, or otherwise, shall any           *
*  Contributor, or anyone who distributes Covered Software as          *
*  permitted above, be liable to You for any direct, indirect,         *
*  special, incidental, or consequential damages of any character      *
*  including, without limitation, damages for lost profits, loss of    *
*  goodwill, work stoppage, computer failure or malfunction, or any    *
*  and all other commercial damages or losses, even if such party      *
*  shall have been informed of the possibility of such damages. This   *
*  limitation of liability shall not apply to liability for death or   *
*  personal injury resulting from such party's negligence to the       *
*  extent applicable law prohibits such limitation. Some               *
*  jurisdictions do not allow the exclusion or limitation of           *
*  incidental or consequential damages, so this exclusion and          *
*  limitation may not apply to You.                                    *
*                                                                      *
************************************************************************

8. Litigation
-------------

Any litigation relating to this License may be brought only in the
courts of a jurisdiction where the defendant maintains its principal
place of business and such litigation shall be governed by laws of that
jurisdiction, without reference to its conflict-of-law provisions.
Nothing in this Section shall prevent a party's ability to bring
cross-claims or counter-claims.

9. Miscellaneous
----------------

This License represents the complete agreement concerning the subject
matter hereof. If any provision of this License is held to be
unenforceable, such provision shall be reformed only to the extent
necessary to make it enforceable. Any law or regulation which provides
that the language of a contract shall be construed against the drafter
shall not be used to construe this License against a Contributor.

10. Versions of the License
---------------------------

10.1. New Versions

Mozilla Foundation is the license steward. Except as provided in Section
10.3, no one other than the license steward has the right to modify or
publish new versions of this License. Each version will be given a
distinguishing version number.

10.2. Effect of New Versions

You may distribute the Covered Software under the terms of the version
of the License under which You originally received the Covered Software,
or under the terms of any subsequent version published by the license
steward.

10.3. Modified Versions

If you create software not governed by this License, and you want to
create a new license for such software, you may create and use a
modified version of this License if you rename the license and remove
any references to the name of the license steward (except to note that
such modified license differs from this License).

10.4. Distributing Source Code Form that is Incompatible With Secondary
Licenses

If You choose to distribute Source Code Form that is Incompatible With
Secondary Licenses under the terms of this version of the License, the
notice described in Exhibit B of this License must be attached.

Exhibit A - Source Code Form License Notice
-------------------------------------------

  This Source Code Form is subject to the terms of the Mozilla Public
  License, v. 2.0. If a copy of the MPL was not distributed with this
  file, You can obtain one at https://mozilla.org/MPL/2.0/.

If it is not possible or desirable to put the notice in a particular
file, then You may include the notice in a location (such as a LICENSE
file in a relevant directory) where a recipient would be likely to look
for such a notice.

You may add additional accurate notices of copyright ownership.

Exhibit B - "Incompatible With Secondary Licenses" Notice
---------------------------------------------------------

  This Source Code Form is "Incompatible With Secondary Licenses", as
  defined by the Mozilla Public License, v. 2.0.
```

## esbuild 0.28.2 — MIT (development tool)

Upstream: <https://github.com/evanw/esbuild>

The following text is reproduced from the installed release's `LICENSE.md`:

```text
MIT License

Copyright (c) 2020 Evan Wallace

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Sweet Times name, mascot and reference materials

The software license does not grant trademark rights in the Sweet Times name, logos, or mascot branding. Separately supplied brand files and reference artwork retain their owners' rights unless expressly licensed otherwise. This does not restrict the GPL rights granted for the software code itself. Third-party software licenses do not assert ownership of the user's original creative materials merely because the application processes or renders them.
