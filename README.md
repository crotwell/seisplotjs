[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.18763878.svg)](https://doi.org/10.5281/zenodo.18763878)

# seisplotjs
Javascript modules for parsing, manipulating and plotting seismic data.

A tutorial with examples of various access and display types can be seen at
[crotwell.github.io/seisplotjs](https://crotwell.github.io/seisplotjs/).
Also see the [wiki](https://github.com/crotwell/seisplotjs/wiki).

> [!WARNING]
> Earthscope will require Authentication starting 2026 Dec 15 for
> seismogram downloads above 1Gb/day/IP. See [here](earthscope_auth.md) for more information.

Install with `npm i --save seisplotjs`.

Import like:
```
import * as sp from 'seisplotjs';
```

To export a Seismogram as uncompressed miniSEED 2 data records:

```js
const bytes = sp.miniseed.toMSeed2(seismogram, 512);
const blob = new Blob([bytes], { type: sp.miniseed.MINISEED_MIME });
```

The optional record size defaults to 4096 bytes. Each segment starts a new
record, keeping gaps intact. The writer uses the segment start time at
millisecond precision and stores subsequent record offsets to the nearest
microsecond. It does not reconstruct source flags, compression, or timing
information lost when creating the Seismogram. Keep the original file for
archival use.

Seisplotjs is divided into submodules:

* [animatedseismograph](https://crotwell.github.io/seisplotjs/api/animatedseismograph.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/animatedseismograph.mts) real time animated seismograph
* [areautil](https://crotwell.github.io/seisplotjs/api/areautil.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/areautil.mts) area utils, lat,lon point inside area
* [axisutil](https://crotwell.github.io/seisplotjs/api/axisutil.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/axisutil.mts) draw title and axis labels
* [components](https://crotwell.github.io/seisplotjs/api/components.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/components.mts) simple web components
* [cssutil](https://crotwell.github.io/seisplotjs/api/cssutil.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/cssutil.mts) simple util to inject css into web document
* [datalink](https://crotwell.github.io/seisplotjs/api/datalink.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/datalink.mts) datalink protocol over web socket to a [Ringserver](https://github.com/EarthScope/ringserver) datalink server
* [dataset](https://crotwell.github.io/seisplotjs/api/dataset.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/dataset.mts) load/save seismic data as zip file
* [datechooser](https://crotwell.github.io/seisplotjs/api/datechooser.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/datechooser.mts) widget to choose dates and times
* [distaz](https://crotwell.github.io/seisplotjs/api/distaz.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/distaz.mts) calculates distance between to lat/lon points
* [fdsnavailability](https://crotwell.github.io/seisplotjs/api/fdsnavailability.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsnavailability.mts) query data availability from an FDSN availability web service
* [fdsncommon](https://crotwell.github.io/seisplotjs/api/fdsncommon.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsncommon.mts) common superclass for services following FDSN pattern
* [fdsndatacenters](https://crotwell.github.io/seisplotjs/api/fdsndatacenters.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsndatacenters.mts) query FDSN data center registry
* [fdsndataselect](https://crotwell.github.io/seisplotjs/api/fdsndataselect.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsndataselect.mts) query seismograms from an FDSN web service
* [fdsnevent](https://crotwell.github.io/seisplotjs/api/fdsnevent.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsnevent.mts) query earthquakes from an FDSN web service
* [fdsneventcomponent](https://crotwell.github.io/seisplotjs/api/fdsneventcomponent.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsneventcomponent.mts) html component for FDSN Event web service options
* [fdsnsourceid](https://crotwell.github.io/seisplotjs/api/fdsnsourceid.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsnsourceid.mts) parse FDSN sourceId
* [fdsnstation](https://crotwell.github.io/seisplotjs/api/fdsnstation.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsnstation.mts) query networks, stations and channels from an FDSN web service
* [fdsnstationcomponent](https://crotwell.github.io/seisplotjs/api/fdsnstationcomponent.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fdsnstationcomponent.mts) html component for FDSN Station web service options
* [fft](https://crotwell.github.io/seisplotjs/api/fft.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/fft.mts) discrete fourier transforms via [OregonDSP](https://www.npmjs.com/package/oregondsp)
* [filter](https://crotwell.github.io/seisplotjs/api/filter.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/filter.mts) timeseries filtering and utility functionality via [OregonDSP](https://www.npmjs.com/package/oregondsp)
* [grouping](https://crotwell.github.io/seisplotjs/api/grouping.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/grouping.mts) grouping of seismograms by criteria like station or orientation
* [handlebarshelpers](https://crotwell.github.io/seisplotjs/api/handlebarshelpers.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/handlebarshelpers.mts) helpers for use with [handlebars](https://handlebarsjs.com/), eg in titles
* [helicorder](https://crotwell.github.io/seisplotjs/api/helicorder.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/helicorder.mts) helicorder style 24 hour plots
* [infotable](https://crotwell.github.io/seisplotjs/api/infotable.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/infotable.mts) component to display information about seismograms
* [irisfedcatalog](https://crotwell.github.io/seisplotjs/api/irisfedcatalog.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/irisfedcatalog.mts) query EarthScope fedcatalog web service
* [leaflet_css](https://crotwell.github.io/seisplotjs/api/leaflet_css.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/leaflet_css.mts) standard css for leaflet
* [leafletutil](https://crotwell.github.io/seisplotjs/api/leafletutil.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/leafletutil.mts) create leaflet maps with stations and earthquakes
* [miniseed](https://crotwell.github.io/seisplotjs/api/miniseed.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/miniseed.mts) reading and writing miniSEED 2 files
* [ms3ehtypes](https://crotwell.github.io/seisplotjs/api/ms3ehtypes.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/ms3ehtypes.mts) autogenerated typescript types for bag extra headers in mseed3
* [mseed3](https://crotwell.github.io/seisplotjs/api/mseed3.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/mseed3.mts) next generation miniseed file format for seismic data
* [mseed3eh](https://crotwell.github.io/seisplotjs/api/mseed3eh.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/mseed3eh.mts) extra header parsing for mseed3
* [mseedarchive](https://crotwell.github.io/seisplotjs/api/mseedarchive.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/mseedarchive.mts) http access to remote miniseed files in a archive format
* [nws](https://crotwell.github.io/seisplotjs/api/nws.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/nws.mts) query US Nation Weather Service for forecast
* [oregondsputil](https://crotwell.github.io/seisplotjs/api/oregondsputil.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/oregondsputil.mts) utils for using the [OregonDSP](https://www.npmjs.com/package/oregondsp) package
* [organizeddisplay](https://crotwell.github.io/seisplotjs/api/organizeddisplay.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/organizeddisplay.mts) organize more complex displays composed of individual pieces
* [organizeddisplayitem](https://crotwell.github.io/seisplotjs/api/organizeddisplayitem.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/organizeddisplayitem.mts) subelements of OrganizedDisplay
* [organizeddisplayselect](https://crotwell.github.io/seisplotjs/api/organizeddisplayselect.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/organizeddisplayselect.mts) select items to display in OrganizedDisplay
* [organizeddisplaytools](https://crotwell.github.io/seisplotjs/api/organizeddisplaytools.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/organizeddisplaytools.mts) user tool widget for OrganizedDisplay
* [particlemotion](https://crotwell.github.io/seisplotjs/api/particlemotion.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/particlemotion.mts) plot of particle motion from seismograms
* [quakeml](https://crotwell.github.io/seisplotjs/api/quakeml.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/quakeml.mts) objects corresponding to elements in a QuakeML xml file
* [ringserverweb](https://crotwell.github.io/seisplotjs/api/ringserverweb.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/ringserverweb.mts) presentation of data pulled from the web interface of a [Ringserver](https://github.com/EarthScope/ringserver)
* [ringserverweb4](https://crotwell.github.io/seisplotjs/api/ringserverweb4.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/ringserverweb4.mts) presentation of data pulled from the web interface of a version 4 [Ringserver](https://github.com/EarthScope/ringserver)
* [sacpolezero](https://crotwell.github.io/seisplotjs/api/sacpolezero.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/sacpolezero.mts) parsing of SAC polezero response file
* [scale](https://crotwell.github.io/seisplotjs/api/scale.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/scale.mts) time and amplitude scale change notification
* [scaleablegraph](https://crotwell.github.io/seisplotjs/api/scaleablegraph.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/scaleablegraph.mts) superclass for scalable plots
* [seedcodec](https://crotwell.github.io/seisplotjs/api/seedcodec.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seedcodec.mts) decompression for seismic data, often used from miniseed
* [seedlink](https://crotwell.github.io/seisplotjs/api/seedlink.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seedlink.mts) seedlink protocol over web socket to a [Ringserver](https://github.com/EarthScope/ringserver) seedlink server
* [seedlink4](https://crotwell.github.io/seisplotjs/api/seedlink4.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seedlink4.mts) seedlink version 4 protocol over web socket to a [Ringserver](https://github.com/EarthScope/ringserver) seedlink server
* [seismogram](https://crotwell.github.io/seisplotjs/api/seismogram.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seismogram.mts) objects representing seismograms and timeseries
* [seismogramloader](https://crotwell.github.io/seisplotjs/api/seismogramloader.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seismogramloader.mts) uses fdsnstation, fdsnevent, taup3 and fdsndataselect to load seismograms
* [seismogramsegment](https://crotwell.github.io/seisplotjs/api/seismogramsegment.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seismogramsegment.mts) objects representing contiguous segments of seismograms
* [seismograph](https://crotwell.github.io/seisplotjs/api/seismograph.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seismograph.mts) plotting of seismograms
* [seismographconfig](https://crotwell.github.io/seisplotjs/api/seismographconfig.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seismographconfig.mts) configuration of seismograph plots
* [seismographconfigeditor](https://crotwell.github.io/seisplotjs/api/seismographconfigeditor.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seismographconfigeditor.mts) editor for configuration of seismograph plots
* [seismographmarker](https://crotwell.github.io/seisplotjs/api/seismographmarker.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seismographmarker.mts) markers on seismograms
* [seismographutil](https://crotwell.github.io/seisplotjs/api/seismographutil.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/seismographutil.mts) low level drawing functions for seismograph
* [sorting](https://crotwell.github.io/seisplotjs/api/sorting.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/sorting.mts) sorting utilites for seismic data
* [spectraplot](https://crotwell.github.io/seisplotjs/api/spectraplot.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/spectraplot.mts) plotting of specta output from the fft module
* [spectrogram](https://crotwell.github.io/seisplotjs/api/spectrogram.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/spectrogram.mts) spectrogram plot for seismograms
* [spelement](https://crotwell.github.io/seisplotjs/api/spelement.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/spelement.mts) superclass for some custom elements
* [stationxml](https://crotwell.github.io/seisplotjs/api/stationxml.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/stationxml.mts) objects corresponding to elements in a StationXML xml file
* [syngine](https://crotwell.github.io/seisplotjs/api/syngine.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/syngine.mts) query EarthScope [Syngine](https://service.earthscope.org/irisws/syngine/docs/1/) web service for synthetic seismograms
* [taper](https://crotwell.github.io/seisplotjs/api/taper.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/taper.mts) tapering of timeseries
* [taup3](https://crotwell.github.io/seisplotjs/api/taup3.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/taup3.mts) travel times of seismic waves via TauP version 3 web service
* [textformat](https://crotwell.github.io/seisplotjs/api/textformat.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/textformat.mts) number formatting
* [transfer](https://crotwell.github.io/seisplotjs/api/transfer.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/transfer.mts) instrument deconvolution of seismograms using response
* [transition](https://crotwell.github.io/seisplotjs/api/transition.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/transition.mts) animation transition helper
* [usgsgeojson](https://crotwell.github.io/seisplotjs/api/usgsgeojson.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/usgsgeojson.mts) query and parse GeoJson from USGS
* [util](https://crotwell.github.io/seisplotjs/api/util.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/util.mts) general utility functions
* [vector](https://crotwell.github.io/seisplotjs/api/vector.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/vector.mts) vector process of seismograms
* [version](https://crotwell.github.io/seisplotjs/api/version.html) [(source)](https://github.com/crotwell/seisplotjs/blob/main/src/version.mts) version of this library




# Upgrade 2 -> 3

There are many incompatible changes, but the most important are that
Seisplotjs 3 now uses typescript,
[luxon](https://moment.github.io/luxon/#/) instead of moment,
html components instead of inserting into a div,
and tries to have a more vanillajs style.

Documentation for previous versions is archived at
[http://www.seis.sc.edu/software/seisplotjs](http://www.seis.sc.edu/software/seisplotjs)


# Development

The current release is on the main branch and new development is done on the
dev branch. If you would like to submit a pull request, please
base it off of the dev branch.
